import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, Building2, Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/trust";

export const Route = createFileRoute("/_authenticated/pharmacy")({
  head: () => ({ meta: [{ title: "Pharmacy operations — PharmaTrack AI" }, { name: "robots", content: "noindex" }] }),
  component: PharmacyPage,
});

const CHAINS = ["Costco", "Walmart", "Walgreens", "CVS Health", "Rite Aid", "Kroger"];

function PharmacyPage() {
  const [chain, setChain] = useState("Costco");

  const { data, isLoading } = useQuery({
    queryKey: ["pharmacy-stream", chain],
    queryFn: async () => {
      const { data: pharms } = await supabase
        .from("pharmacies")
        .select("id, name, city, state")
        .eq("chain_name", chain)
        .limit(50);
      const pharmIds = (pharms ?? []).map((p) => p.id);
      const { data: prices } = await supabase
        .from("prices")
        .select("id, price_cash, trust_score, reported_at, drug_id, pharmacy_id, drugs(brand_name, generic_name, strength), pharmacies(name, city, state)")
        .in("pharmacy_id", pharmIds.length ? pharmIds : ["00000000-0000-0000-0000-000000000000"])
        .order("reported_at", { ascending: false })
        .limit(80);
      return { pharms: pharms ?? [], prices: prices ?? [] };
    },
  });

  const stats = useMemo(() => {
    const prices = data?.prices ?? [];
    if (!prices.length) return { count: 0, avg: 0, trust: 0, locations: 0 };
    const cashPrices = prices.map((p) => Number(p.price_cash) || 0).filter(Boolean);
    return {
      count: prices.length,
      avg: cashPrices.reduce((a, b) => a + b, 0) / Math.max(cashPrices.length, 1),
      trust: prices.reduce((a, b) => a + (Number(b.trust_score) || 0), 0) / prices.length,
      locations: data?.pharms.length ?? 0,
    };
  }, [data]);

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <span className="font-mono text-[11px] uppercase tracking-wider text-accent">Pharmacy console</span>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-4xl font-light tracking-tight md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
            Operational visibility for <em className="font-serif italic text-accent">{chain}</em>.
          </h1>
          <button className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90">
            <Upload className="h-4 w-4" /> Upload price feed
          </button>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Real-time benchmarking against every major US chain. Surface margin leakage, fix misaligned NDC pricing, and respond to competitor moves before the next refill cycle.
        </p>
      </motion.div>

      <div className="mt-8 flex flex-wrap gap-2">
        {CHAINS.map((c) => (
          <button
            key={c}
            onClick={() => setChain(c)}
            className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
              chain === c ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <Stat label="Live SKUs" value={stats.count} icon={Activity} />
        <Stat label="Avg cash price" value={formatPrice(stats.avg)} icon={ArrowDownRight} />
        <Stat label="Mean trust score" value={`${Math.round(stats.trust * 100)}%`} icon={ArrowUpRight} />
        <Stat label="Locations tracked" value={stats.locations} icon={Building2} />
      </div>

      <section className="mt-10 overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          <span>Latest price reports</span>
          <span className="inline-flex items-center gap-1.5 text-success">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" /> Streaming
          </span>
        </div>
        {isLoading ? (
          <div className="flex h-40 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Drug</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3 text-right">Cash price</th>
                <th className="px-5 py-3 text-right">Trust</th>
                <th className="px-5 py-3 text-right">Reported</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {(data?.prices ?? []).slice(0, 30).map((p) => (
                <tr key={p.id} className="hover:bg-secondary/30">
                  <td className="px-5 py-3">
                    <div className="font-medium text-foreground">{p.drugs?.brand_name ?? p.drugs?.generic_name}</div>
                    <div className="text-xs text-muted-foreground">{p.drugs?.strength}</div>
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{p.pharmacies?.city}, {p.pharmacies?.state}</td>
                  <td className="px-5 py-3 text-right font-mono">{formatPrice(Number(p.price_cash))}</td>
                  <td className="px-5 py-3 text-right font-mono text-xs">{Math.round((Number(p.trust_score) || 0) * 100)}%</td>
                  <td className="px-5 py-3 text-right font-mono text-xs text-muted-foreground">
                    {new Date(p.reported_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value, icon: Icon }: { label: string; value: string | number; icon: typeof Activity }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-3 text-3xl font-light tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
        {value}
      </div>
    </div>
  );
}
