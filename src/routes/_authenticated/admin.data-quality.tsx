import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Database, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";

async function requireSystemAdmin() {
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) throw redirect({ to: "/auth" });
  const { data } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userRes.user.id)
    .eq("role", "system_admin")
    .maybeSingle();
  if (!data) throw redirect({ to: "/dashboard" });
}

export const Route = createFileRoute("/_authenticated/admin/data-quality")({
  beforeLoad: requireSystemAdmin,
  head: () => ({ meta: [{ title: "Data quality — PharmaTrack admin" }, { name: "robots", content: "noindex" }] }),
  component: DataQualityPage,
});

function DataQualityPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["data-quality"],
    queryFn: async () => {
      const [drugs, drugsWithRx, drugsNoBrand, pharmaciesNoLatLng, pricesStale, anomalies] = await Promise.all([
        supabase.from("drugs").select("*", { count: "exact", head: true }),
        supabase.from("drugs").select("*", { count: "exact", head: true }).not("rxnorm_cui", "is", null),
        supabase.from("drugs").select("*", { count: "exact", head: true }).is("brand_name", null),
        supabase.from("pharmacies").select("*", { count: "exact", head: true }).is("latitude", null),
        supabase.from("prices").select("*", { count: "exact", head: true })
          .lt("reported_at", new Date(Date.now() - 30 * 86400_000).toISOString()),
        supabase.from("price_anomalies").select("*", { count: "exact", head: true }).eq("resolved", false),
      ]);
      return {
        drugs_total: drugs.count ?? 0,
        drugs_with_rxnorm: drugsWithRx.count ?? 0,
        drugs_no_brand: drugsNoBrand.count ?? 0,
        pharmacies_no_latlng: pharmaciesNoLatLng.count ?? 0,
        prices_stale_30d: pricesStale.count ?? 0,
        unresolved_anomalies: anomalies.count ?? 0,
      };
    },
    refetchInterval: 30_000,
  });

  const metrics = data ? [
    { label: "Drugs (total)", value: data.drugs_total, ok: data.drugs_total > 1000, icon: Database },
    { label: "Drugs with RxNorm CUI", value: `${data.drugs_with_rxnorm} / ${data.drugs_total}`, ok: data.drugs_with_rxnorm > 200, icon: CheckCircle2 },
    { label: "Drugs missing brand_name", value: data.drugs_no_brand, ok: data.drugs_no_brand < data.drugs_total * 0.5, icon: AlertTriangle },
    { label: "Pharmacies missing lat/lng", value: data.pharmacies_no_latlng, ok: data.pharmacies_no_latlng === 0, icon: AlertTriangle },
    { label: "Prices older than 30 days", value: data.prices_stale_30d, ok: data.prices_stale_30d < 100, icon: AlertTriangle },
    { label: "Unresolved anomalies", value: data.unresolved_anomalies, ok: data.unresolved_anomalies === 0, icon: AlertTriangle },
  ] : [];

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-3xl font-light tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
          Data quality
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Live signals on catalog completeness, freshness, and anomaly counts. Refreshes every 30s.
        </p>

        {isLoading ? (
          <div className="mt-12 flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading metrics…
          </div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {metrics.map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.label} className={`rounded-2xl border p-5 ${m.ok ? "border-border/60" : "border-destructive/40 bg-destructive/5"}`}>
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">{m.label}</p>
                    <Icon className={`h-4 w-4 ${m.ok ? "text-primary" : "text-destructive"}`} />
                  </div>
                  <p className="mt-3 text-2xl font-light">{m.value}</p>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
