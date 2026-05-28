import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { ArrowRight, MapPin, Pill, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { TrustBadge } from "@/components/trust-badge";
import { SaveAlertActions } from "@/components/save-alert-actions";
import { AlternativesPanel } from "@/components/alternatives-panel";
import { WholesaleInsuranceWidget } from "@/components/wholesale-insurance-widget";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/trust";

export const Route = createFileRoute("/drug/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Drug pricing — PharmaTrack AI` },
      {
        name: "description",
        content: `Real-time pricing intelligence, trust-scored, with AI explanations.`,
      },
      { name: "robots", content: "index,follow" },
      // canonical hint
      { property: "og:type", content: "article" },
      { property: "og:url", content: `/drug/${params.id}` },
    ],
  }),
  component: DrugDetailPage,
});

function DrugDetailPage() {
  const { id } = Route.useParams();

  const { data: drug, isLoading } = useQuery({
    queryKey: ["drug-detail", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("drugs")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

  const { data: prices } = useQuery({
    queryKey: ["drug-detail-prices", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prices")
        .select(`id, price_cash, trust_score, reported_at, pharmacies(name, chain_name, city, state)`)
        .eq("drug_id", id)
        .order("price_cash", { ascending: true })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  const stats = useMemo(() => {
    if (!prices?.length) return null;
    const cash = prices.map((p) => Number(p.price_cash ?? 0)).filter((n) => n > 0);
    const min = Math.min(...cash);
    const max = Math.max(...cash);
    const avg = cash.reduce((a, b) => a + b, 0) / cash.length;
    return { min, max, avg, spread: max - min, savings: Math.round(((max - min) / max) * 100) };
  }, [prices]);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-12">
        <Link
          to="/search"
          className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Back to search
        </Link>

        {isLoading || !drug ? (
          <div className="mt-12 h-40 animate-pulse rounded-lg border border-border/60 bg-secondary/40" />
        ) : (
          <>
            <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-b border-border/60 pb-10">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1 text-xs">
                  <Pill className="h-3.5 w-3.5 text-accent" />
                  {drug.therapeutic_class ?? "Prescription"}
                  {drug.is_generic && <span className="text-muted-foreground">· generic</span>}
                </div>
                <h1
                  className="mt-4 text-5xl font-light leading-[1.05] tracking-tight md:text-6xl"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {drug.brand_name ?? drug.generic_name}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  {drug.generic_name}
                  {drug.strength ? ` · ${drug.strength}` : ""}
                  {drug.dosage_form ? ` · ${drug.dosage_form}` : ""}
                  {drug.manufacturer ? ` · ${drug.manufacturer}` : ""}
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                <SaveAlertActions drugId={id} suggestedThreshold={stats?.avg} />
                <Link
                  to="/compare"
                  search={{ drug_id: id }}
                  className="group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
                >
                  Compare all pharmacies
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>

            {/* Stats */}
            {stats && (
              <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
                <Stat label="Lowest price" value={formatPrice(stats.min)} accent />
                <Stat label="Median market" value={formatPrice(stats.avg)} />
                <Stat label="Highest price" value={formatPrice(stats.max)} />
                <Stat label="Potential savings" value={`${stats.savings}%`} accent />
              </div>
            )}

            <WholesaleInsuranceWidget drugId={id} marketLow={stats?.min} />

            {/* Spread bar */}
            {stats && (
              <div className="mt-10 rounded-lg border border-border/60 bg-card p-6">
                <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{formatPrice(stats.min)}</span>
                  <span className="font-mono uppercase tracking-wider">Price spread</span>
                  <span>{formatPrice(stats.max)}</span>
                </div>
                <div className="relative h-2 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500"
                    style={{ width: "100%" }}
                  />
                  <div
                    aria-hidden
                    className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-background bg-foreground"
                    style={{
                      left: `${Math.min(95, Math.max(0, ((stats.avg - stats.min) / stats.spread) * 100))}%`,
                    }}
                  />
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Median is positioned across the full spread between cheapest and most expensive
                  verified pharmacy in this dataset.
                </p>
              </div>
            )}

            {/* Pharmacies */}
            <h2
              className="mt-16 text-2xl font-medium tracking-tight"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Where to fill it
            </h2>
            <div className="mt-6 divide-y divide-border/60 rounded-lg border border-border/60 bg-card">
              {(prices ?? []).slice(0, 10).map((row, i) => {
                const pharm = row.pharmacies as unknown as {
                  name: string;
                  chain_name?: string | null;
                  city?: string | null;
                  state?: string | null;
                };
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-4 px-5 py-4 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="w-6 font-mono text-xs text-muted-foreground">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">
                          {pharm?.chain_name ?? pharm?.name}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {pharm?.city}, {pharm?.state}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <TrustBadge score={Number(row.trust_score ?? 0.5)} />
                      <div className="w-20 text-right font-mono text-base font-medium text-foreground">
                        {formatPrice(Number(row.price_cash ?? 0))}
                      </div>
                    </div>
                  </div>
                );
              })}
              {!prices?.length && (
                <div className="px-5 py-12 text-center text-sm text-muted-foreground">
                  No pricing data available yet for this drug.
                </div>
              )}
            </div>

            <div className="mt-8">
              <AlternativesPanel drugId={id} />
            </div>

            <div className="mt-12 flex items-start gap-3 rounded-lg border border-border/60 bg-secondary/40 p-5 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <p>
                Prices update continuously from partner feeds, CMS NADAC, and verified pharmacy
                submissions. Every price ships with a deterministic trust score combining source
                reliability, freshness decay, and verification status. Confirm at the pharmacy
                before purchasing.
              </p>
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-border/60 bg-card p-5">
      <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </div>
      <div
        className={`mt-2 text-3xl font-light tracking-tight ${accent ? "text-accent" : "text-foreground"}`}
        style={{ fontFamily: "var(--font-display)" }}
      >
        {value}
      </div>
    </div>
  );
}
