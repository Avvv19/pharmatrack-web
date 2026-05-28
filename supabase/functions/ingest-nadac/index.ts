// ingest-nadac
// Pulls the latest CMS NADAC weekly file from data.medicaid.gov (Socrata API),
// upserts into public.nadac_prices, and reports match rate vs public.drugs by NDC.
//
// Auth: system_admin only (uses _shared/requireAdmin).
// Footprint: file is small (~tens of thousands of rows JSON, ~5-15 MB). Fits one
// Worker invocation — no resume cursor needed.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logEvent, flushLogs } from "../_shared/axiomLogger.ts";
import { requireSystemAdmin } from "../_shared/requireAdmin.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Socrata dataset for NADAC reference data, refreshed weekly by CMS.
// Returns JSON; supports $limit / $where / $order.
const NADAC_DATASET = "https://data.medicaid.gov/resource/dfr3-7niq.json";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

type NadacRow = {
  ndc?: string;
  ndc_description?: string;
  nadac_per_unit?: string;
  pricing_unit?: string;
  pharmacy_type_indicator?: string;
  otc?: string;
  effective_date?: string;
  classification_for_rate_setting?: string;
  pricing_type?: string;
};

function normalizeNdc(raw: string | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11) return digits;
  // 10-digit forms: pad to 11 (5-4-2 layout by assumption — CMS typically
  // distributes 11-digit already, so this is a safety net).
  if (digits.length === 10) return "0" + digits;
  return digits || null;
}

async function recordIngestStatus(
  sb: ReturnType<typeof createClient>,
  patch: Record<string, unknown>,
) {
  // Upsert into public.ingest_status keyed on source.
  await sb.from("ingest_status").upsert({
    source: "nadac",
    updated_at: new Date().toISOString(),
    ...patch,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const denied = await requireSystemAdmin(req);
  if (denied) return new Response(denied.body, { status: denied.status, headers: cors });

  const t0 = Date.now();
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  await recordIngestStatus(sb, { status: "running", started_at: new Date().toISOString() });

  try {
    // Pull most recent NADAC rows. Socrata caps at 50K per request by default
    // when $limit is set; we ask for a generous slice ordered by effective_date desc.
    const url = `${NADAC_DATASET}?$limit=50000&$order=effective_date DESC`;
    const res = await fetch(url, {
      headers: { "User-Agent": "PharmaTrack/1.0 (+ingest-nadac)" },
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`NADAC fetch failed: ${res.status} ${txt.slice(0, 200)}`);
    }
    const rows = (await res.json()) as NadacRow[];

    // Index of existing drugs by NDC for fast matching.
    const ndcs = Array.from(new Set(
      rows.map((r) => normalizeNdc(r.ndc)).filter((x): x is string => !!x),
    ));

    // Resolve drug_id mappings in chunks (PostgREST IN list cap).
    const drugMap = new Map<string, string>();
    const chunkSize = 1000;
    for (let i = 0; i < ndcs.length; i += chunkSize) {
      const chunk = ndcs.slice(i, i + chunkSize);
      const { data, error } = await sb
        .from("drugs")
        .select("id, ndc_code")
        .in("ndc_code", chunk);
      if (error) throw error;
      for (const d of data ?? []) {
        if (d.ndc_code) drugMap.set(d.ndc_code, d.id);
      }
    }

    // Build upsert payload. Dedupe by (ndc_code, effective_date) before send
    // to avoid Postgres conflict on the unique constraint within a single batch.
    type Up = {
      ndc_code: string;
      drug_id: string | null;
      ndc_description: string | null;
      nadac_per_unit: number;
      pricing_unit: string | null;
      effective_date: string;
      pricing_type: string | null;
      otc: boolean;
      classification: string | null;
    };
    const seen = new Set<string>();
    const upserts: Up[] = [];
    let skipped = 0;
    let classGeneric = 0, classBrand = 0, classNull = 0;

    for (const r of rows) {
      const ndc = normalizeNdc(r.ndc);
      const eff = r.effective_date?.slice(0, 10);
      const perUnit = r.nadac_per_unit ? Number(r.nadac_per_unit) : NaN;
      if (!ndc || !eff || !Number.isFinite(perUnit)) { skipped++; continue; }
      const key = `${ndc}|${eff}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const cls = r.classification_for_rate_setting ?? null;
      if (cls === "G") classGeneric++;
      else if (cls === "B") classBrand++;
      else classNull++;
      upserts.push({
        ndc_code: ndc,
        drug_id: drugMap.get(ndc) ?? null,
        ndc_description: r.ndc_description ?? null,
        nadac_per_unit: perUnit,
        pricing_unit: r.pricing_unit ?? null,
        effective_date: eff,
        pricing_type: r.pricing_type ?? null,
        otc: (r.otc ?? "N").toUpperCase() === "Y",
        classification: cls,
      });
    }

    // Upsert in batches to keep payloads reasonable.
    let inserted = 0;
    const batchSize = 500;
    for (let i = 0; i < upserts.length; i += batchSize) {
      const batch = upserts.slice(i, i + batchSize);
      const { error } = await sb
        .from("nadac_prices")
        .upsert(batch, { onConflict: "ndc_code,effective_date", ignoreDuplicates: false });
      if (error) throw error;
      inserted += batch.length;
    }

    const matched = upserts.filter((u) => u.drug_id !== null).length;
    const matchRate = upserts.length ? +(100 * matched / upserts.length).toFixed(1) : 0;

    await recordIngestStatus(sb, {
      status: "complete",
      rows_processed: rows.length,
      total_estimate: rows.length,
      last_error: null,
    });

    logEvent({
      function_name: "ingest-nadac",
      status: "success",
      duration_ms: Date.now() - t0,
      rows_fetched: rows.length,
      rows_inserted: inserted,
      rows_skipped: skipped,
      drug_match_rate_pct: matchRate,
    });
    await flushLogs();

    return Response.json({
      status: "ok",
      rows_fetched: rows.length,
      rows_upserted: inserted,
      rows_skipped: skipped,
      unique_ndcs: ndcs.length,
      drug_match_rate_pct: matchRate,
      classification: { generic: classGeneric, brand: classBrand, unclassified: classNull },
      duration_ms: Date.now() - t0,
    }, { headers: cors });
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    await recordIngestStatus(sb, { status: "error", last_error: msg });
    logEvent({
      function_name: "ingest-nadac",
      status: "error",
      duration_ms: Date.now() - t0,
      error_message: msg,
    });
    await flushLogs();
    return Response.json({ status: "error", error: msg }, { status: 500, headers: cors });
  }
});
