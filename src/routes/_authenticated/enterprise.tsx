import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Briefcase, Code2, Download, KeyRound, Layers, TrendingDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/trust";

export const Route = createFileRoute("/_authenticated/enterprise")({
  head: () => ({ meta: [{ title: "Enterprise portal — PharmaTrack AI" }, { name: "robots", content: "noindex" }] }),
  component: EnterprisePage,
});

function EnterprisePage() {
  const { data: byClass } = useQuery({
    queryKey: ["enterprise-class"],
    queryFn: async () => {
      const { data: drugs } = await supabase.from("drugs").select("id, therapeutic_class");
      const { data: prices } = await supabase.from("prices").select("drug_id, price_cash");
      const byDrug = new Map<string, number[]>();
      (prices ?? []).forEach((p) => {
        const arr = byDrug.get(p.drug_id) ?? [];
        arr.push(Number(p.price_cash) || 0);
        byDrug.set(p.drug_id, arr);
      });
      const acc: Record<string, { count: number; total: number; spread: number }> = {};
      (drugs ?? []).forEach((d) => {
        const cls = d.therapeutic_class || "Uncategorized";
        const arr = byDrug.get(d.id) ?? [];
        if (!arr.length) return;
        const min = Math.min(...arr);
        const max = Math.max(...arr);
        const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
        if (!acc[cls]) acc[cls] = { count: 0, total: 0, spread: 0 };
        acc[cls].count += 1;
        acc[cls].total += avg;
        acc[cls].spread += max - min;
      });
      return Object.entries(acc)
        .map(([cls, v]) => ({ cls, count: v.count, avg: v.total / v.count, spread: v.spread / v.count }))
        .sort((a, b) => b.spread - a.spread)
        .slice(0, 8);
    },
  });

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <span className="font-mono text-[11px] uppercase tracking-wider text-accent">Enterprise</span>
        <h1 className="mt-3 text-4xl font-light tracking-tight md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
          The arbitrage layer for <em className="font-serif italic text-accent">self-funded plans.</em>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Quantify formulary waste across your member population. Cited, deterministic, ready to defend to your board.
        </p>
      </motion.div>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <KPI label="Members covered" value="48,210" icon={Briefcase} />
        <KPI label="Annualized leakage" value="$2.4M" icon={TrendingDown} accent />
        <KPI label="Formulary classes" value={byClass?.length ?? 0} icon={Layers} />
        <KPI label="API calls (30d)" value="184,902" icon={Code2} />
      </div>

      <section className="mt-10 rounded-2xl border border-border bg-card p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-medium">Top arbitrage opportunities by therapeutic class</h2>
          <button className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-4 text-xs font-medium hover:bg-secondary">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
        <div className="overflow-hidden rounded-xl border border-border/60">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Class</th>
                <th className="px-5 py-3 text-right">Drugs</th>
                <th className="px-5 py-3 text-right">Avg price</th>
                <th className="px-5 py-3 text-right">Avg spread</th>
                <th className="px-5 py-3">Opportunity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {(byClass ?? []).map((row) => {
                const pct = Math.min(100, (row.spread / Math.max(row.avg, 1)) * 100);
                return (
                  <tr key={row.cls} className="hover:bg-secondary/30">
                    <td className="px-5 py-3 font-medium">{row.cls}</td>
                    <td className="px-5 py-3 text-right font-mono">{row.count}</td>
                    <td className="px-5 py-3 text-right font-mono">{formatPrice(row.avg)}</td>
                    <td className="px-5 py-3 text-right font-mono text-accent">{formatPrice(row.spread)}</td>
                    <td className="px-5 py-3">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-accent" />
            <h2 className="text-base font-medium">API credentials</h2>
          </div>
          <div className="rounded-xl border border-border/60 bg-background p-4 font-mono text-xs">
            <div className="text-muted-foreground">Production key</div>
            <div className="mt-1 truncate text-foreground">pk_live_ent_••••••••••••••••5f3a</div>
          </div>
          <button className="mt-4 inline-flex h-9 items-center rounded-full border border-border px-4 text-xs font-medium hover:bg-secondary">
            Rotate key
          </button>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-4 text-base font-medium">Quick start</h2>
          <pre className="overflow-x-auto rounded-xl border border-border/60 bg-background p-4 font-mono text-[11px] leading-relaxed">
{`curl https://api.pharmatrack.ai/v1/price \\
  -H "Authorization: Bearer pk_live_ent_..." \\
  -G --data-urlencode "ndc=00071015523" \\
     --data-urlencode "zip=10001"`}
          </pre>
        </div>
      </section>
    </main>
  );
}

function KPI({ label, value, icon: Icon, accent }: { label: string; value: string | number; icon: typeof Briefcase; accent?: boolean }) {
  return (
    <div className={`rounded-2xl border p-5 ${accent ? "border-accent/30 bg-accent/5" : "border-border bg-card"}`}>
      <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className={`mt-3 text-3xl font-light tracking-tight ${accent ? "text-accent" : ""}`} style={{ fontFamily: "var(--font-display)" }}>
        {value}
      </div>
    </div>
  );
}
