// ingest-fda-ndc
// Uses the openFDA REST API (https://api.fda.gov/drug/ndc.json) which is
// paginated (limit 1000 per call, skip up to 25000 without API key, more with).
// Resumable via public.ingest_status.cursor = "next skip value".
//
// Run repeatedly until status='complete'. Each invocation handles ~10-15k
// rows within the ~150s wall-clock budget.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logEvent, flushLogs } from "../_shared/axiomLogger.ts";
import { requireSystemAdmin } from "../_shared/requireAdmin.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SOURCE = "fda_ndc";
const PAGE = 1000;
const MAX_SKIP_NO_KEY = 25000; // openFDA hard limit without an API key
const WALL_CLOCK_BUDGET_MS = 130_000;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

type Row = {
  ndc_code: string;
  generic_name: string;
  brand_name: string | null;
  manufacturer: string | null;
  dosage_form: string | null;
  strength: string | null;
};

function pickStrength(activeIngredients: Array<{ name?: string; strength?: string }> | undefined): string | null {
  if (!activeIngredients?.length) return null;
  return activeIngredients
    .map((a) => a.strength)
    .filter(Boolean)
    .join(" / ") || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const denied = await requireSystemAdmin(req);
  if (denied) return new Response(denied.body, { status: denied.status, headers: cors });
  const t0 = Date.now();
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  let reset = false;
  try { reset = !!(await req.json().catch(() => ({})))?.reset; } catch { /**/ }

  if (reset) {
    await sb.from("ingest_status").upsert({
      source: SOURCE, cursor: "0", rows_processed: 0,
      status: "idle", last_error: null,
      started_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  const { data: statusRow } = await sb.from("ingest_status").select("*").eq("source", SOURCE).maybeSingle();
  let skip = parseInt(statusRow?.cursor ?? "0", 10) || 0;
  let rowsProcessed = statusRow?.rows_processed ?? 0;

  await sb.from("ingest_status").upsert({
    source: SOURCE, status: "running",
    started_at: statusRow?.started_at ?? new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  try {
    let total: number | null = null;
    while (Date.now() - t0 < WALL_CLOCK_BUDGET_MS) {
      if (skip >= MAX_SKIP_NO_KEY) {
        await sb.from("ingest_status").upsert({
          source: SOURCE, cursor: String(skip), rows_processed: rowsProcessed,
          total_estimate: total, status: "complete",
          last_error: "reached openFDA 25k skip ceiling (no API key); first 25k records ingested",
          updated_at: new Date().toISOString(),
        });
        break;
      }

      const url = `https://api.fda.gov/drug/ndc.json?limit=${PAGE}&skip=${skip}`;
      const res = await fetch(url);
      if (res.status === 404) {
        // End of results
        await sb.from("ingest_status").upsert({
          source: SOURCE, cursor: String(skip), rows_processed: rowsProcessed,
          total_estimate: total, status: "complete",
          updated_at: new Date().toISOString(),
        });
        break;
      }
      if (!res.ok) throw new Error(`openFDA ${res.status} at skip=${skip}`);
      const j = await res.json();
      if (total === null) total = j?.meta?.results?.total ?? null;

      const results: any[] = j?.results ?? [];
      if (!results.length) break;

      const batch: Row[] = [];
      const seen = new Set<string>();
      for (const r of results) {
        const ndc = r?.product_ndc;
        const generic = r?.generic_name;
        if (!ndc || !generic) continue;
        if (seen.has(ndc)) continue;
        seen.add(ndc);
        batch.push({
          ndc_code: String(ndc),
          generic_name: String(generic).toLowerCase(),
          brand_name: r?.brand_name ? String(r.brand_name) : null,
          manufacturer: r?.labeler_name ? String(r.labeler_name) : null,
          dosage_form: r?.dosage_form ? String(r.dosage_form) : null,
          strength: pickStrength(r?.active_ingredients),
        });
      }

      if (batch.length) {
        const { error } = await sb.from("drugs").upsert(batch, { onConflict: "ndc_code" });
        if (error) throw new Error(`upsert: ${error.message}`);
        rowsProcessed += batch.length;
      }
      skip += PAGE;

      await sb.from("ingest_status").upsert({
        source: SOURCE, cursor: String(skip), rows_processed: rowsProcessed,
        total_estimate: total, status: "running",
        updated_at: new Date().toISOString(),
      });

      if (results.length < PAGE) {
        await sb.from("ingest_status").upsert({
          source: SOURCE, cursor: String(skip), rows_processed: rowsProcessed,
          total_estimate: total, status: "complete",
          updated_at: new Date().toISOString(),
        });
        break;
      }
    }

    if (Date.now() - t0 >= WALL_CLOCK_BUDGET_MS) {
      await sb.from("ingest_status").upsert({
        source: SOURCE, cursor: String(skip), rows_processed: rowsProcessed,
        total_estimate: total, status: "paused",
        updated_at: new Date().toISOString(),
      });
    }

    logEvent({ function_name: "ingest-fda-ndc", status: "success",
      duration_ms: Date.now() - t0, rows_processed: rowsProcessed, cursor: skip, total });
    await flushLogs();
    return Response.json({
      status: Date.now() - t0 >= WALL_CLOCK_BUDGET_MS ? "paused" : "complete",
      rows_processed: rowsProcessed,
      cursor: skip,
      total_estimate: total,
    }, { headers: cors });
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    await sb.from("ingest_status").upsert({
      source: SOURCE, cursor: String(skip), status: "error", last_error: msg,
      rows_processed: rowsProcessed, updated_at: new Date().toISOString(),
    });
    logEvent({ function_name: "ingest-fda-ndc", status: "error",
      duration_ms: Date.now() - t0, error_message: msg });
    await flushLogs();
    return Response.json({ error: msg, rows_processed: rowsProcessed, cursor: skip }, { status: 500, headers: cors });
  }
});
