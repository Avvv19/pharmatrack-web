import { useQuery } from "@tanstack/react-query";
import { Info, TrendingDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/trust";

/**
 * Shows two transparency rails:
 *   1. NADAC wholesale baseline (CMS pharmacy acquisition cost) — what the
 *      pharmacy paid. Anything you see above this is markup + dispensing fee.
 *   2. Insurance copay estimator — typical out-of-pocket by tier for the
 *      common 2026 plan types. Pure estimate, not a quote.
 */
export function WholesaleInsuranceWidget({
  drugId,
  marketLow,
}: {
  drugId: string;
  marketLow?: number;
}) {
  const { data: nadac } = useQuery({
    queryKey: ["nadac-baseline", drugId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nadac_prices")
        .select("nadac_per_unit, pricing_unit, effective_date, classification")
        .eq("drug_id", drugId)
        .order("effective_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: tiers } = useQuery({
    queryKey: ["copay-tiers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tier_copay_estimates")
        .select("plan_type, tier_level, tier_label, copay_low, copay_high")
        .order("plan_type", { ascending: true })
        .order("tier_level", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  // Estimate per-30-day cost from NADAC unit price (assume ~30 units).
  const baselineEst =
    nadac?.nadac_per_unit != null
      ? Number(nadac.nadac_per_unit) * 30
      : null;
  const markupPct =
    baselineEst && marketLow ? Math.max(0, Math.round(((marketLow - baselineEst) / baselineEst) * 100)) : null;

  const byPlan = (tiers ?? []).reduce<Record<string, typeof tiers>>((acc, t) => {
    (acc[t.plan_type] ||= []).push(t);
    return acc;
  }, {});

  return (
    <div className="mt-10 grid gap-6 md:grid-cols-2">
      {/* Wholesale baseline */}
      <div className="rounded-lg border border-border/60 bg-card p-6">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <TrendingDown className="h-3.5 w-3.5 text-accent" />
          Wholesale baseline (NADAC)
        </div>
        {baselineEst ? (
          <>
            <div
              className="mt-3 text-3xl font-light tracking-tight text-foreground"
              style={{ fontFamily: "var(--font-display)" }}
            >
              ~{formatPrice(baselineEst)}
              <span className="ml-2 text-sm text-muted-foreground">/ 30-day est.</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              CMS-published pharmacy acquisition cost
              {nadac?.effective_date ? ` (${nadac.effective_date})` : ""}
              {nadac?.classification === "G"
                ? " · generic"
                : nadac?.classification === "B"
                  ? " · brand"
                  : ""}
              . Anything above this is markup + dispensing fee.
            </p>
            {markupPct != null && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs">
                Lowest market price is <span className="font-mono font-medium">+{markupPct}%</span> over wholesale
              </div>
            )}
          </>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            No CMS NADAC reference price published for this NDC yet. We update
            this weekly from data.medicaid.gov.
          </p>
        )}
      </div>

      {/* Insurance estimator */}
      <div className="rounded-lg border border-border/60 bg-card p-6">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <Info className="h-3.5 w-3.5 text-accent" />
          Typical insurance copay (2026)
        </div>
        {tiers?.length ? (
          <div className="mt-3 space-y-3">
            {Object.entries(byPlan).map(([plan, rows]) => (
              <div key={plan}>
                <div className="text-xs font-medium text-foreground">{plan}</div>
                <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {(rows ?? []).slice(0, 4).map((r) => (
                    <div key={r.tier_level} className="flex justify-between">
                      <span className="truncate">{r.tier_label}</span>
                      <span className="font-mono text-foreground">
                        {r.copay_low != null && r.copay_high != null
                          ? `$${r.copay_low}–$${r.copay_high}`
                          : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="pt-1 text-[11px] leading-relaxed text-muted-foreground">
              Estimates only. Your actual copay depends on your specific plan,
              deductible status, and formulary tier. Check your plan's
              formulary or call your insurer to confirm.
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Insurance estimates unavailable.</p>
        )}
      </div>
    </div>
  );
}
