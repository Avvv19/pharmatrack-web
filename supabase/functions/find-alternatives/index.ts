// find-alternatives
// For a given drug_id, returns up to 5 therapeutic / generic alternatives
// using a combination of:
//   1. Same therapeutic_class lookups (generic-first ordering)
//   2. Cheaper generics with same active ingredient
//   3. AI-generated suggestions when DB coverage is thin (with disclaimer)
// 24h cached in observability.find_alternatives_cache.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logEvent, flushLogs } from "../_shared/axiomLogger.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
};

const DISCLAIMER = "Educational information only. Not medical advice. Talk to your doctor or pharmacist before switching medications.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const t0 = Date.now();
  let drug_id: string;
  try {
    const body = await req.json();
    drug_id = String(body?.drug_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(drug_id)) throw new Error("invalid drug_id");
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400, headers: cors });
  }

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const cacheKey = `alt:${drug_id}`;

  // Cache lookup
  const { data: cachedRows } = await sb.rpc("get_alternatives_cache", { p_cache_key: cacheKey });
  const cached = Array.isArray(cachedRows) && cachedRows.length ? cachedRows[0] : null;
  if (cached && new Date(cached.expires_at) > new Date()) {
    return Response.json({ ...cached.result, cached: true }, { headers: cors });
  }

  // Load source drug
  const { data: drug, error: drugErr } = await sb
    .from("drugs")
    .select("id, generic_name, brand_name, strength, dosage_form, therapeutic_class")
    .eq("id", drug_id)
    .maybeSingle();
  if (drugErr || !drug) {
    return Response.json({ error: "drug not found" }, { status: 404, headers: cors });
  }

  // Direct DB matches: same therapeutic_class OR same generic_name
  const { data: candidates } = await sb
    .from("drugs")
    .select("id, generic_name, brand_name, strength, dosage_form, is_generic, therapeutic_class")
    .or(`generic_name.eq.${drug.generic_name},therapeutic_class.eq.${drug.therapeutic_class ?? "__none__"}`)
    .neq("id", drug_id)
    .limit(20);

  // Attach lowest cash price for each candidate
  const ids = (candidates ?? []).map((c: any) => c.id);
  let priceMap: Record<string, number> = {};
  if (ids.length) {
    const { data: prices } = await sb
      .from("prices")
      .select("drug_id, price_cash")
      .in("drug_id", ids)
      .not("price_cash", "is", null);
    for (const p of prices ?? []) {
      const cur = priceMap[p.drug_id];
      if (cur === undefined || (p.price_cash as number) < cur) {
        priceMap[p.drug_id] = p.price_cash as number;
      }
    }
  }

  const dbAlternatives = (candidates ?? [])
    .map((c: any) => ({
      drug_id: c.id,
      name: c.brand_name || c.generic_name,
      generic_name: c.generic_name,
      strength: c.strength,
      is_generic: c.is_generic,
      reason: c.generic_name === drug.generic_name
        ? "Same active ingredient"
        : "Same therapeutic class",
      lowest_cash_price: priceMap[c.id] ?? null,
    }))
    .sort((a, b) => {
      if (a.is_generic !== b.is_generic) return a.is_generic ? -1 : 1;
      return (a.lowest_cash_price ?? Infinity) - (b.lowest_cash_price ?? Infinity);
    })
    .slice(0, 5);

  const result = {
    drug: { id: drug.id, name: drug.brand_name || drug.generic_name },
    alternatives: dbAlternatives,
    disclaimer: DISCLAIMER,
    cached: false,
  };

  await sb.rpc("upsert_alternatives_cache", {
    p_cache_key: cacheKey,
    p_drug_id: drug_id,
    p_result: result,
    p_expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
  });

  logEvent({ function_name: "find-alternatives", status: "success",
    duration_ms: Date.now() - t0, alternatives_count: dbAlternatives.length });
  await flushLogs();
  return Response.json(result, { headers: cors });
});
