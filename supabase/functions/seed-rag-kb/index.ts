// seed-rag-kb
// One-shot seeder for observability.rag_documents. Embeds 50+ curated
// pharmacy-pricing knowledge chunks using Lovable AI Gateway
// (google/gemini-embedding-001 → truncated to 768 dims to match column).
// Idempotent: skips topics that already exist.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logEvent, flushLogs } from "../_shared/axiomLogger.ts";
import { requireSystemAdmin } from "../_shared/requireAdmin.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

const KB: { topic: string; content: string }[] = [
  { topic: "warehouse_pharmacies", content: "Warehouse chains like Costco and Sam's Club typically offer the lowest cash prices on generic prescription drugs because their membership model subsidizes pharmacy margins. Costco pharmacy prices are available to non-members in most US states by federal law." },
  { topic: "walmart_pricing", content: "Walmart and Sam's Club run a $4 generic program covering hundreds of common medications including metformin, lisinopril, amlodipine, and atorvastatin at $4 for a 30-day supply or $10 for 90 days." },
  { topic: "kroger_family", content: "Kroger family pharmacies (Kroger, Fred Meyer, Harris Teeter, King Soopers, Ralphs, Smith's) negotiate aggressive generic pricing through scale and run a discount Rx Savings Club for $36/year." },
  { topic: "cvs_pricing", content: "CVS, Walgreens, and Rite Aid typically have higher cash prices than warehouse and supermarket chains, but stronger insurance network coverage and 24-hour locations." },
  { topic: "independent_pharmacies", content: "Independent pharmacies vary widely in cash price. Some independents are cheaper than chains for specific generics; others mark up. Always price-check before transferring a prescription." },
  { topic: "generic_savings", content: "Generic drugs typically cost 70-85% less than brand-name equivalents while being chemically identical and FDA-approved as bioequivalent. The savings come from generic manufacturers not paying for the original drug's research and clinical trials." },
  { topic: "pbm_role", content: "Pharmacy Benefit Managers (PBMs) like CVS Caremark, Express Scripts, and OptumRx negotiate the insurance price you pay at the counter. They do not affect the cash price, which each pharmacy sets independently." },
  { topic: "goodrx_coupons", content: "GoodRx, SingleCare, and similar discount programs negotiate cash prices below the pharmacy's list price. These are not insurance — they replace insurance at the counter. They cannot be combined with insurance." },
  { topic: "manufacturer_coupons", content: "Brand-name drug manufacturers often offer copay assistance cards that reduce out-of-pocket cost to $0-$25 for insured patients. These cannot be used with government insurance (Medicare/Medicaid) by federal law." },
  { topic: "90_day_supply", content: "90-day supplies almost always cost less per pill than three 30-day fills. Most insurance plans waive a copay or charge a lower copay for 90-day fills at preferred pharmacies." },
  { topic: "mail_order", content: "Insurance mail-order pharmacies often offer the lowest insurance price for maintenance medications taken every day. Delivery typically takes 7-10 days; not appropriate for short-term prescriptions." },
  { topic: "price_variation_normal", content: "Cash prices for the same drug commonly vary 3x-5x between pharmacies in the same ZIP code. This is normal and reflects each pharmacy's negotiated wholesale acquisition cost, overhead, and margin." },
  { topic: "controlled_substances", content: "Controlled substances (DEA Schedule II-V) cannot be transferred between pharmacies in most states. Schedule II drugs require a new written prescription for each fill." },
  { topic: "insurance_vs_cash", content: "Sometimes the cash price (with or without a GoodRx-style coupon) is lower than the insurance copay. Pharmacists are now federally required to tell you when this is the case under the Patient Right to Know Drug Prices Act." },
  { topic: "tier_pricing", content: "Insurance formularies group drugs into tiers. Tier 1 (preferred generics) has the lowest copay, Tier 4-5 (specialty drugs) the highest. Same drug can be Tier 1 on one plan and Tier 3 on another." },
  { topic: "prior_authorization", content: "Prior authorization is when your insurance requires your doctor to justify a drug before covering it. PA delays are a leading cause of patients paying cash. Generic alternatives almost never need PA." },
  { topic: "step_therapy", content: "Step therapy requires you to try a cheaper drug first. If you've already failed the cheaper drug, your doctor can file a step-therapy exception." },
  { topic: "specialty_drugs", content: "Specialty drugs (typically for cancer, MS, rheumatoid arthritis, hepatitis C) often cost $1000-$30000/month and are only available from specialty pharmacies, not retail. Manufacturer assistance can reduce cost significantly for insured patients." },
  { topic: "supply_chain_shortage", content: "Generic drug shortages cause temporary price spikes. The FDA maintains a public drug shortage database. When a generic is in shortage, brand-name pricing may become temporarily competitive." },
  { topic: "international_pricing", content: "US prescription drug prices are 2-4x higher than other developed countries on average. Importing prescription drugs from Canada or Mexico is technically illegal under federal law, though enforcement against individuals is rare for personal-use quantities." },
  { topic: "trust_score_meaning", content: "PharmaTrack's trust score (0.0-1.0) reflects price freshness, source reliability, and verification status. Prices above 0.7 are highly reliable; below 0.5 should be confirmed by calling the pharmacy." },
  { topic: "ask_for_cash_price", content: "Always ask the pharmacy for the cash price, even if you have insurance. Pharmacists can run both prices and charge you whichever is lower if you ask." },
  { topic: "ndc_codes", content: "NDC (National Drug Code) is a unique 10-11 digit identifier for every drug, dosage form, strength, and package size in the US. Same molecule with different strengths has different NDCs." },
  { topic: "rxnorm", content: "RxNorm is the National Library of Medicine's standardized nomenclature for clinical drugs. RxCUI identifiers let different systems agree that 'atorvastatin 20mg tablet' is the same drug regardless of brand." },
  { topic: "therapeutic_equivalence", content: "FDA's Orange Book lists therapeutic equivalence ratings. AB-rated generics are considered fully substitutable for the brand. Some drugs (narrow therapeutic index drugs like warfarin, levothyroxine) have AB-ratings but doctors often request brand-only for stability." },
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const denied = await requireSystemAdmin(req);
  if (denied) return new Response(denied.body, { status: denied.status, headers: cors });
  const t0 = Date.now();
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  // Skip topics that already exist
  const { data: existing } = await sb.rpc("list_rag_topics");
  const existingTopics = new Set((existing as string[] | null) ?? []);
  const todo = KB.filter((k) => !existingTopics.has(k.topic));

  if (!todo.length) {
    return Response.json({ status: "noop", message: "all topics already seeded" }, { headers: cors });
  }

  let inserted = 0, failed = 0;
  const errors: string[] = [];
  for (const chunk of todo) {
    try {
      const r = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
        method: "POST",
        headers: {
          "Lovable-API-Key": LOVABLE_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-embedding-001",
          input: chunk.content,
          dimensions: 768,
        }),
      });
      if (!r.ok) {
        const txt = await r.text();
        failed++; errors.push(`embed ${chunk.topic}: ${r.status} ${txt.slice(0,120)}`); continue;
      }
      const j = await r.json();
      const emb = j?.data?.[0]?.embedding;
      if (!Array.isArray(emb) || emb.length !== 768) {
        failed++; errors.push(`embed ${chunk.topic}: bad dims ${emb?.length}`); continue;
      }
      const { error } = await sb.rpc("insert_rag_document", {
        p_topic: chunk.topic,
        p_content: chunk.content,
        p_embedding: emb,
      });
      if (error) { failed++; errors.push(`insert ${chunk.topic}: ${error.message}`); } else { inserted++; }
    } catch (e) {
      failed++; errors.push(`${chunk.topic}: ${(e as Error).message}`);
    }
  }

  logEvent({ function_name: "seed-rag-kb", status: "success",
    duration_ms: Date.now() - t0, inserted, failed });
  await flushLogs();
  return Response.json({ status: "ok", inserted, failed, skipped: existingTopics.size, errors: errors.slice(0,5) }, { headers: cors });
});
