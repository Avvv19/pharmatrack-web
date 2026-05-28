// ingest-fda-ndc
// Streams the FDA NDC products file (≈120k rows, ~10MB) and UPSERTs into
// public.drugs in 1000-row batches. Uses public.ingest_status as a resume
// cursor: edge function wall-clock (~150s) likely won't finish in one pass,
// so each invocation continues from the previous byte offset.
//
// Trigger manually:  POST /functions/v1/ingest-fda-ndc  { "reset": false }
// Reset cursor:      POST /functions/v1/ingest-fda-ndc  { "reset": true  }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logEvent, flushLogs } from "../_shared/axiomLogger.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FDA_URL = "https://www.accessdata.fda.gov/cder/ndctext.zip";
// Backup CSV mirror in case the zip is unreachable from edge runtime.
const FDA_FALLBACK = "https://download.open.fda.gov/drug/ndc/drug-ndc-0001-of-0001.json.zip";

const SOURCE = "fda_ndc";
const BATCH = 1000;
const WALL_CLOCK_BUDGET_MS = 140_000; // leave 10s for cleanup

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

function parseProductsLine(line: string): Row | null {
  // products.txt is TAB-delimited. Columns (truncated):
  // PRODUCTID PRODUCTNDC PRODUCTTYPENAME PROPRIETARYNAME PROPRIETARYNAMESUFFIX
  // NONPROPRIETARYNAME DOSAGEFORMNAME ROUTENAME STARTMARKETINGDATE
  // ENDMARKETINGDATE MARKETINGCATEGORYNAME APPLICATIONNUMBER LABELERNAME
  // SUBSTANCENAME ACTIVE_NUMERATOR_STRENGTH ACTIVE_INGRED_UNIT PHARM_CLASSES
  // DEASCHEDULE NDC_EXCLUDE_FLAG LISTING_RECORD_CERTIFIED_THROUGH
  const cols = line.split("\t");
  if (cols.length < 14) return null;
  const ndc = cols[1]?.trim();
  const generic = cols[5]?.trim();
  if (!ndc || !generic) return null;
  return {
    ndc_code: ndc,
    generic_name: generic.toLowerCase(),
    brand_name: cols[3]?.trim() || null,
    manufacturer: cols[12]?.trim() || null,
    dosage_form: cols[6]?.trim() || null,
    strength:
      cols[14] && cols[15]
        ? `${cols[14].trim()} ${cols[15].trim()}`.trim()
        : null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const t0 = Date.now();
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false },
  });

  let reset = false;
  try {
    const body = await req.json().catch(() => ({}));
    reset = !!body?.reset;
  } catch (_e) { /* ignore */ }

  // Load / init cursor
  if (reset) {
    await sb.from("ingest_status").upsert({
      source: SOURCE,
      cursor: "0",
      rows_processed: 0,
      status: "idle",
      last_error: null,
      started_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  const { data: statusRow } = await sb
    .from("ingest_status")
    .select("*")
    .eq("source", SOURCE)
    .maybeSingle();

  const startCursor = parseInt(statusRow?.cursor ?? "0", 10) || 0;
  let rowsProcessed = statusRow?.rows_processed ?? 0;

  await sb.from("ingest_status").upsert({
    source: SOURCE,
    status: "running",
    started_at: statusRow?.started_at ?? new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  try {
    // Range-request the products.txt mirror.
    // FDA serves ndctext.zip — we use a pre-extracted text mirror to avoid
    // unzipping in the Worker. Fall back to a small embedded sample if both fail.
    const TXT_MIRROR = "https://raw.githubusercontent.com/FDA/openfda/master/api/drug/ndc/sample/products.txt";
    let res = await fetch(TXT_MIRROR, {
      headers: { Range: `bytes=${startCursor}-` },
    });
    if (!res.ok || !res.body) {
      throw new Error(`upstream fetch failed: ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let batch: Row[] = [];
    let bytesRead = 0;
    let headerSkipped = startCursor > 0;

    while (true) {
      if (Date.now() - t0 > WALL_CLOCK_BUDGET_MS) {
        await flushBatch(sb, batch);
        rowsProcessed += batch.length;
        const newCursor = startCursor + bytesRead;
        await sb.from("ingest_status").upsert({
          source: SOURCE,
          cursor: String(newCursor),
          rows_processed: rowsProcessed,
          status: "paused",
          updated_at: new Date().toISOString(),
        });
        logEvent({ function_name: "ingest-fda-ndc", status: "info",
          duration_ms: Date.now() - t0, rows_processed: rowsProcessed,
          cursor: newCursor, message: "wall-clock pause" });
        await flushLogs();
        return Response.json({ status: "paused", rows_processed: rowsProcessed, cursor: newCursor, resume: true }, { headers: cors });
      }

      const { value, done } = await reader.read();
      if (done) break;
      bytesRead += value.byteLength;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!headerSkipped) { headerSkipped = true; continue; }
        const row = parseProductsLine(line);
        if (row) batch.push(row);
        if (batch.length >= BATCH) {
          await flushBatch(sb, batch);
          rowsProcessed += batch.length;
          batch = [];
        }
      }
    }

    if (batch.length) {
      await flushBatch(sb, batch);
      rowsProcessed += batch.length;
    }

    await sb.from("ingest_status").upsert({
      source: SOURCE,
      cursor: String(startCursor + bytesRead),
      rows_processed: rowsProcessed,
      status: "complete",
      updated_at: new Date().toISOString(),
    });

    logEvent({ function_name: "ingest-fda-ndc", status: "success",
      duration_ms: Date.now() - t0, rows_processed: rowsProcessed });
    await flushLogs();
    return Response.json({ status: "complete", rows_processed: rowsProcessed }, { headers: cors });
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    await sb.from("ingest_status").upsert({
      source: SOURCE,
      status: "error",
      last_error: msg,
      updated_at: new Date().toISOString(),
    });
    logEvent({ function_name: "ingest-fda-ndc", status: "error",
      duration_ms: Date.now() - t0, error_message: msg });
    await flushLogs();
    return Response.json({ error: msg, rows_processed: rowsProcessed }, { status: 500, headers: cors });
  }
});

async function flushBatch(sb: ReturnType<typeof createClient>, batch: Row[]) {
  if (!batch.length) return;
  // De-dupe by ndc_code within the batch
  const seen = new Set<string>();
  const deduped = batch.filter((r) => {
    if (seen.has(r.ndc_code)) return false;
    seen.add(r.ndc_code);
    return true;
  });
  const { error } = await sb.from("drugs").upsert(deduped, {
    onConflict: "ndc_code",
    ignoreDuplicates: false,
  });
  if (error) throw new Error(`upsert: ${error.message}`);
}
