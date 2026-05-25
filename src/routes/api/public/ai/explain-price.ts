import { createFileRoute } from "@tanstack/react-router";

/**
 * AI explain endpoint — STUB.
 * TODO: Replace with Railway API call to /v1/ai/explain-price once the
 *       Railway service is live. Until then, returns a realistic, deterministic
 *       mock so the frontend pricing comparison + drug detail pages work
 *       end-to-end.
 */
export const Route = createFileRoute("/api/public/ai/explain-price")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as {
          drug_id?: string;
          best_price?: number | null;
          best_pharmacy?: string | null;
        };

        // Simulate model latency
        await new Promise((r) => setTimeout(r, 350));

        const best = body.best_pharmacy ?? "the cheapest pharmacy";
        const price =
          body.best_price != null
            ? `$${Number(body.best_price).toFixed(2)}`
            : "the lowest available price";

        const summary = `${best} is offering ${price} primarily because it operates on a cash-direct model with thinner pharmacy markups and minimal PBM intermediation. Chains with higher prices typically have negotiated insurance contracts that include a 25–40% retail spread to offset uninsured cash transactions.`;

        const drivers = [
          "PBM contract spread (mean 28% on this therapeutic class)",
          "Manufacturer rebate eligibility — generics qualify for MAC pricing",
          "Cash-pay markup policy varies 12% between national chains",
          "Local market competition reduces price by ~14% in dense metros",
        ];

        const citations = [
          { source: "CMS NADAC", date: new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10) },
          { source: "Express Scripts public contract", date: "2025-09-12" },
          { source: "GoodRx Research market scan", date: "2025-11-04" },
          { source: "Pharmacy Benefit Manager Accountability Act analysis", date: "2024-08-22" },
        ];

        return Response.json({
          summary,
          drivers,
          citations,
          confidence: 0.82,
          model: "stub-explain-v1",
          trace_id: `stub-${Date.now()}`,
        });
      },
    },
  },
});
