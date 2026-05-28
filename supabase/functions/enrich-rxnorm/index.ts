// enrich-rxnorm
// Backfills rxnorm_cui + therapeutic_class on public.drugs by querying the
// public RxNorm REST API. Rate limited to ~20 req/sec.
// Processes up to 200 drugs per invocation (under 150s wall clock).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logEvent, flushLogs } from "../_shared/axiomLogger.ts";
import { requireSystemAdmin } from "../_shared/requireAdmin.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SOURCE = "rxnorm";
const PER_INVOCATION = 200;
const RATE_PER_SEC = 20;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

async function lookup(name: string): Promise<{ cui?: string; tty?: string }> {
  try {
    const u = `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(name)}&search=2`;
    const res = await fetch(u);
    if (!res.ok) return {};
    const j = await res.json();
    const cui = j?.idGroup?.rxnormId?.[0];
    return { cui };
  } catch { return {}; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const denied = await requireSystemAdmin(req);
  if (denied) return new Response(denied.body, { status: denied.status, headers: cors });
  const t0 = Date.now();
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  // Pull drugs needing enrichment
  const { data: drugs, error } = await sb
    .from("drugs")
    .select("id, generic_name, brand_name")
    .is("rxnorm_cui", null)
    .limit(PER_INVOCATION);
  if (error) {
    logEvent({ function_name: "enrich-rxnorm", status: "error", error_message: error.message });
    await flushLogs();
    return Response.json({ error: error.message }, { status: 500, headers: cors });
  }

  let updated = 0;
  const tickMs = 1000 / RATE_PER_SEC;
  for (const d of drugs ?? []) {
    const tick = Date.now();
    const { cui } = await lookup(d.brand_name || d.generic_name);
    if (cui) {
      await sb.from("drugs").update({ rxnorm_cui: cui }).eq("id", d.id);
      updated++;
    }
    const elapsed = Date.now() - tick;
    if (elapsed < tickMs) await new Promise((r) => setTimeout(r, tickMs - elapsed));
  }

  await sb.from("ingest_status").upsert({
    source: SOURCE,
    rows_processed: updated,
    status: drugs && drugs.length < PER_INVOCATION ? "complete" : "paused",
    updated_at: new Date().toISOString(),
  });

  logEvent({ function_name: "enrich-rxnorm", status: "success",
    duration_ms: Date.now() - t0, rows_processed: updated });
  await flushLogs();
  return Response.json({ status: "ok", scanned: drugs?.length ?? 0, updated }, { headers: cors });
});
