// explain-price-difference
// Uses Lovable AI Gateway (google/gemini-2.5-flash) to explain WHY the same
// drug costs different amounts at two pharmacies. 24h cache by
// (drug_id, pharmacy_a, pharmacy_b). Daily call cap from system_config.
// Falls back to a deterministic template on any LLM/parse failure.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLISHABLE = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
const MODEL = "google/gemini-2.5-flash";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `
You are PharmaTrack's pricing analyst. You explain to US patients WHY
the same prescription drug costs different amounts at different
pharmacies. You are factual, calm, and never alarmist.

You ALWAYS ground explanations in these known industry patterns:
- Chain warehouse pharmacies (Costco, Sam's Club) typically have lower
  cash prices because of membership-funded margin structures.
- Walmart and Kroger family chains negotiate aggressive generic
  pricing through scale.
- CVS, Walgreens, Rite Aid typically have higher cash prices but
  better insurance networks.
- Independents vary widely; some are cheaper than chains, some are
  more expensive.
- Generic drugs typically cost 70-85% less than brand-name equivalents.
- Pharmacy Benefit Managers (PBMs) negotiate insurance prices; cash
  prices are set independently by each pharmacy.

You output STRICT JSON only, no markdown, no code fences. Schema:
{
  "explanation": "string, 100-200 words",
  "citations": [
    {"type": "data_point" | "industry_pattern", "text": "string"}
  ],
  "confidence": "high" | "medium" | "low"
}

NEVER include:
- Specific dollar amounts or percentages not provided in the input
- Medical advice
- Claims about specific patient situations
- Recommendations to take or avoid any drug
- The patient's personal information

ALWAYS include:
- At least one citation from a known industry pattern
- Plain language a non-pharmacist can understand
- An invitation to compare more pharmacies
`.trim();

type Pharmacy = {
  id: string;
  name: string;
  chain_name: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
};

type Citation = { type: "data_point" | "industry_pattern"; text: string };

type ParsedExplanation = {
  explanation: string;
  citations: Citation[];
  confidence: "high" | "medium" | "low";
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function validateExplanation(raw: unknown): ParsedExplanation | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const explanation = typeof r.explanation === "string" ? r.explanation.trim() : "";
  const confidence = r.confidence;
  if (!explanation || explanation.length < 30) return null;
  if (confidence !== "high" && confidence !== "medium" && confidence !== "low") return null;
  if (!Array.isArray(r.citations)) return null;
  const citations: Citation[] = [];
  for (const c of r.citations) {
    if (!c || typeof c !== "object") continue;
    const cr = c as Record<string, unknown>;
    if ((cr.type === "data_point" || cr.type === "industry_pattern") && typeof cr.text === "string" && cr.text.trim()) {
      citations.push({ type: cr.type, text: cr.text.trim() });
    }
  }
  if (!citations.length) return null;
  return { explanation, citations, confidence };
}

function fallbackExplanation(
  a: Pharmacy,
  b: Pharmacy,
  isGeneric: boolean,
  drugName: string,
): ParsedExplanation {
  const aChain = (a.chain_name ?? "").toLowerCase();
  const bChain = (b.chain_name ?? "").toLowerCase();
  const anyCostco = aChain.includes("costco") || bChain.includes("costco") || aChain.includes("sam") || bChain.includes("sam");
  const aIndep = !a.chain_name;
  const bIndep = !b.chain_name;
  const mixedChainIndep = aIndep !== bIndep;

  let explanation: string;
  let pattern: string;

  if (anyCostco) {
    explanation = `Membership warehouse pharmacies such as Costco and Sam's Club typically post lower cash prices than traditional drugstores. Their membership-funded margin model lets them treat the pharmacy as a low-margin service rather than a primary profit center. The other pharmacy in this comparison operates on a standard retail margin structure, which is the most common reason for a spread of this size on ${drugName}. We recommend comparing at least three pharmacies in your area before filling a prescription.`;
    pattern = "Membership warehouse pharmacies (Costco, Sam's Club) are widely documented to price generics and cash prescriptions below traditional chain drugstores.";
  } else if (mixedChainIndep) {
    explanation = `Large pharmacy chains and independent pharmacies set cash prices independently. Chains often benefit from scale-based generic purchasing, while independents may price higher on common generics but more competitively on specialty drugs. For ${drugName}, the spread you're seeing reflects this structural difference rather than a difference in the drug itself. It's worth checking one or two more pharmacies to confirm where the best cash price is in your area.`;
    pattern = "Independent and chain pharmacies set cash prices independently of insurance-negotiated rates; structural differences in purchasing power explain most of the spread.";
  } else if (isGeneric) {
    explanation = `Cash prices for generic drugs vary widely between pharmacies, even for the same NDC. Each pharmacy sets its own cash-pay markup on top of acquisition cost, and those markups can differ by 30-50% on common generics. Pharmacy Benefit Managers negotiate insurance prices, but cash prices like the ones shown here are not bound by any PBM contract. Comparing a few more pharmacies usually reveals one or two clear outliers on either side.`;
    pattern = "Generic drug cash prices are not bound by PBM contracts; pharmacies set their own cash markups, which is the dominant driver of spread.";
  } else {
    explanation = `Pharmacies set their own cash prices for each prescription independently of the prices they negotiate with insurance carriers. The spread you're seeing on ${drugName} reflects different cash-pay markup policies, local market competition, and each pharmacy's own purchasing arrangements. None of these differences relate to the drug itself - the medication is identical. Comparing a few more pharmacies is the best way to confirm the cheapest cash price near you.`;
    pattern = "Pharmacy cash prices are set independently of insurance-negotiated rates; markup policy and local competition drive most of the spread.";
  }

  return {
    explanation,
    citations: [{ type: "industry_pattern", text: pattern }],
    confidence: "medium",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const startedAt = Date.now();

  // --- Auth check ---
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }
  const userClient = createClient(SUPABASE_URL, PUBLISHABLE, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) return jsonResponse({ error: "Unauthorized" }, 401);
  const userId = userData.user.id;

  // --- Parse + validate body ---
  let body: { drug_id?: string; pharmacy_a_id?: string; pharmacy_b_id?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }
  const { drug_id, pharmacy_a_id, pharmacy_b_id } = body ?? {};
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (
    !drug_id || !pharmacy_a_id || !pharmacy_b_id ||
    !uuidRe.test(drug_id) || !uuidRe.test(pharmacy_a_id) || !uuidRe.test(pharmacy_b_id) ||
    pharmacy_a_id === pharmacy_b_id
  ) {
    return jsonResponse({ error: "drug_id, pharmacy_a_id, pharmacy_b_id required (distinct uuids)" }, 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const cacheKey = `${drug_id}:${pharmacy_a_id}:${pharmacy_b_id}`;

  // --- Cache hit (24h) ---
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: cached } = await admin
    .schema("observability")
    .from("ai_explanations")
    .select("id, explanation_text, citations, model_used, created_at")
    .eq("cache_key", cacheKey)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (cached) {
    return jsonResponse({
      explanation: cached.explanation_text,
      citations: cached.citations,
      confidence: "high",
      cached: true,
      model_used: cached.model_used,
      trace_id: cached.id,
    });
  }

  // --- Daily call cap ---
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const [{ count: callsToday }, { data: capRow }] = await Promise.all([
    admin
      .schema("observability")
      .from("ai_explanations")
      .select("id", { count: "exact", head: true })
      .gte("created_at", todayStart.toISOString())
      .neq("model_used", "cap_reached"),
    admin.from("system_config").select("value").eq("key", "ai_daily_call_cap").maybeSingle(),
  ]);

  const cap = (capRow?.value as { limit?: number; warning_threshold?: number } | null) ?? null;
  const limit = cap?.limit ?? 200;
  const warn = cap?.warning_threshold ?? 150;
  const used = callsToday ?? 0;
  if (used >= warn && used < limit) {
    console.warn(JSON.stringify({ event: "ai_cap_warning", used, limit, warn }));
  }

  // --- Fetch drug + pharmacies + latest prices ---
  const [drugQ, pharmAQ, pharmBQ, priceAQ, priceBQ] = await Promise.all([
    admin.from("drugs").select("id, brand_name, generic_name, strength, dosage_form, is_generic, therapeutic_class, manufacturer").eq("id", drug_id).maybeSingle(),
    admin.from("pharmacies").select("id, name, chain_name, city, state, zip").eq("id", pharmacy_a_id).maybeSingle(),
    admin.from("pharmacies").select("id, name, chain_name, city, state, zip").eq("id", pharmacy_b_id).maybeSingle(),
    admin.from("prices").select("price_cash, quantity").eq("drug_id", drug_id).eq("pharmacy_id", pharmacy_a_id).order("reported_at", { ascending: false }).limit(1).maybeSingle(),
    admin.from("prices").select("price_cash, quantity").eq("drug_id", drug_id).eq("pharmacy_id", pharmacy_b_id).order("reported_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const drug = drugQ.data;
  const pharmA = pharmAQ.data as Pharmacy | null;
  const pharmB = pharmBQ.data as Pharmacy | null;
  const priceA = priceAQ.data?.price_cash != null ? Number(priceAQ.data.price_cash) : null;
  const priceB = priceBQ.data?.price_cash != null ? Number(priceBQ.data.price_cash) : null;
  const qtyA = priceAQ.data?.quantity ?? 30;
  const qtyB = priceBQ.data?.quantity ?? 30;

  if (!drug || !pharmA || !pharmB || priceA == null || priceB == null) {
    return jsonResponse({ error: "Missing drug, pharmacy, or price data" }, 404);
  }

  const drugName = `${drug.brand_name ?? drug.generic_name}${drug.strength ? " " + drug.strength : ""}`.trim();

  // Helper: insert audit row.
  const logRow = async (
    parsed: ParsedExplanation,
    modelUsed: string,
    tokensIn: number | null,
    tokensOut: number | null,
  ) => {
    const latencyMs = Date.now() - startedAt;
    const { data: ins, error: insErr } = await admin
      .schema("observability")
      .from("ai_explanations")
      .insert({
        user_id: userId,
        drug_id,
        pharmacy_a_id,
        pharmacy_b_id,
        price_a: priceA,
        price_b: priceB,
        explanation_text: parsed.explanation,
        citations: parsed.citations,
        model_used: modelUsed,
        tokens_in: tokensIn,
        tokens_out: tokensOut,
        latency_ms: latencyMs,
        cached: false,
        cache_key: cacheKey,
      })
      .select("id")
      .single();
    if (insErr) console.error("ai_explanations insert error", insErr);
    return { trace_id: ins?.id ?? null, latencyMs };
  };

  // --- Cap reached → fallback, log as cap_reached ---
  if (used >= limit) {
    const fb = fallbackExplanation(pharmA, pharmB, !!drug.is_generic, drugName);
    const { trace_id } = await logRow(fb, "cap_reached", null, null);
    return jsonResponse({
      explanation: fb.explanation,
      citations: fb.citations,
      confidence: fb.confidence,
      cached: false,
      model_used: "cap_reached",
      trace_id,
    });
  }

  // --- Build user prompt ---
  const diff = Math.abs(priceA - priceB);
  const higher = priceA > priceB ? "higher at A" : "higher at B";
  const pctBase = Math.min(priceA, priceB);
  const pctDiff = pctBase > 0 ? Math.round((diff / pctBase) * 100) : 0;

  const userPrompt = `Drug: ${drugName} ${drug.dosage_form ?? ""}
Therapeutic class: ${drug.therapeutic_class ?? "unspecified"}
Is generic: ${drug.is_generic ? "yes" : "no"}
Pharmacy A: ${pharmA.name} (${pharmA.chain_name ?? "independent"}) in ${pharmA.city ?? "?"}, ${pharmA.state ?? "?"}
Price A: $${priceA.toFixed(2)} cash, quantity ${qtyA}
Pharmacy B: ${pharmB.name} (${pharmB.chain_name ?? "independent"}) in ${pharmB.city ?? "?"}, ${pharmB.state ?? "?"}
Price B: $${priceB.toFixed(2)} cash, quantity ${qtyB}
Price difference: $${diff.toFixed(2)} (${pctDiff}% ${higher})

Explain in plain English why this difference exists, referencing known industry patterns. Output strict JSON per the schema.`;

  // --- Call Lovable AI Gateway ---
  let parsed: ParsedExplanation | null = null;
  let modelUsed = MODEL;
  let tokensIn: number | null = null;
  let tokensOut: number | null = null;
  let rawText = "";

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.2,
        max_tokens: 600,
        response_format: { type: "json_object" },
      }),
    });
    clearTimeout(t);

    if (!aiRes.ok) {
      console.error("ai gateway non-200", aiRes.status, await aiRes.text().catch(() => ""));
    } else {
      const json = await aiRes.json();
      rawText = json.choices?.[0]?.message?.content ?? "";
      tokensIn = json.usage?.prompt_tokens ?? null;
      tokensOut = json.usage?.completion_tokens ?? null;
      try {
        parsed = validateExplanation(JSON.parse(rawText));
      } catch {
        parsed = null;
      }
    }
  } catch (e) {
    console.error("ai gateway threw", e);
  }

  if (!parsed) {
    parsed = fallbackExplanation(pharmA, pharmB, !!drug.is_generic, drugName);
    modelUsed = "fallback_template";
    tokensIn = null;
    tokensOut = null;
  }

  const { trace_id } = await logRow(parsed, modelUsed, tokensIn, tokensOut);

  return jsonResponse({
    explanation: parsed.explanation,
    citations: parsed.citations,
    confidence: parsed.confidence,
    cached: false,
    model_used: modelUsed,
    trace_id,
    _debug_raw: Deno.env.get("DEBUG_AI") === "1" ? rawText : undefined,
  });
});
