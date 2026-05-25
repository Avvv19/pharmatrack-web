import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Bell, Bookmark, Loader2, Plus, Search as SearchIcon, TrendingDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatPrice } from "@/lib/trust";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — PharmaTrack AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user } = useAuth();

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: saved, isLoading: savedLoading } = useQuery({
    queryKey: ["saved-drugs", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("saved_drugs")
        .select(`id, created_at, drugs ( id, brand_name, generic_name, strength, therapeutic_class )`)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: alerts, isLoading: alertsLoading } = useQuery({
    queryKey: ["alerts", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("alerts")
        .select(`id, threshold_price, is_active, alert_type, last_triggered_at, drugs ( id, brand_name, generic_name )`)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  })();

  const firstName = (profile?.full_name as string | undefined)?.split(" ")[0] ?? "";

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
          Your dashboard
        </span>
        <h1
          className="mt-3 text-4xl font-light tracking-tight md:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {greeting}
          {firstName ? `, ${firstName}` : ""}.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Track prices, set alerts, save on your prescriptions.
        </p>
      </motion.div>

      {/* Quick stats */}
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <StatCard
          icon={Bookmark}
          label="Saved drugs"
          value={saved?.length ?? 0}
          loading={savedLoading}
        />
        <StatCard
          icon={Bell}
          label="Active alerts"
          value={(alerts ?? []).filter((a) => a.is_active).length}
          loading={alertsLoading}
        />
        <StatCard
          icon={TrendingDown}
          label="Est. monthly savings"
          value={formatPrice(saved?.length ? saved.length * 47 : 0)}
          loading={savedLoading}
        />
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {/* Saved drugs */}
        <section className="rounded-2xl border border-border bg-card p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-base font-medium text-foreground">Saved drugs</h2>
            <Link
              to="/search"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90"
            >
              <Plus className="h-3 w-3" /> Add
            </Link>
          </div>
          {savedLoading ? (
            <Skeleton />
          ) : (saved?.length ?? 0) === 0 ? (
            <Empty
              icon={SearchIcon}
              title="No saved drugs yet"
              cta={{ label: "Search drugs", to: "/search" }}
            />
          ) : (
            <ul className="divide-y divide-border/60">
              {saved!.map((s) => (
                <li key={s.id} className="py-3">
                  <Link
                    to="/compare"
                    search={{ drug_id: s.drugs?.id }}
                    className="flex items-center justify-between text-sm hover:text-accent"
                  >
                    <span>
                      <span className="font-medium text-foreground">
                        {s.drugs?.brand_name ?? s.drugs?.generic_name}
                      </span>
                      <span className="ml-2 text-muted-foreground">{s.drugs?.strength}</span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      compare →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Alerts */}
        <section className="rounded-2xl border border-border bg-card p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-base font-medium text-foreground">Price alerts</h2>
          </div>
          {alertsLoading ? (
            <Skeleton />
          ) : (alerts?.length ?? 0) === 0 ? (
            <Empty
              icon={Bell}
              title="No alerts set"
              description="Open a drug comparison to set a price alert."
            />
          ) : (
            <ul className="divide-y divide-border/60">
              {alerts!.map((a) => (
                <li key={a.id} className="py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground">
                      {a.drugs?.brand_name ?? a.drugs?.generic_name}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      below {formatPrice(Number(a.threshold_price))}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="mt-12">
        <div className="mb-4 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Workspaces</div>
        <div className="grid gap-4 md:grid-cols-3">
          <Workspace to="/pharmacy" title="Pharmacy console" desc="Benchmark every SKU against the national stream. Defend your margins in real time." accent="Operations" />
          <Workspace to="/enterprise" title="Enterprise portal" desc="Quantify formulary leakage across your member base. Export defensible arbitrage." accent="Self-funded plans" />
          <Workspace to="/admin" title="Admin · Compliance" desc="Audit trail, consent ledger, and access control. HIPAA-aligned by construction." accent="Governance" />
        </div>
      </section>
    </main>
  );
}

function Workspace({ to, title, desc, accent }: { to: string; title: string; desc: string; accent: string }) {
  return (
    <Link to={to} className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-colors hover:border-accent/40 hover:bg-accent/[0.02]">
      <div className="font-mono text-[10px] uppercase tracking-wider text-accent">{accent}</div>
      <div className="mt-2 text-lg font-medium" style={{ fontFamily: "var(--font-display)" }}>{title}</div>
      <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
      <span className="mt-4 inline-block font-mono text-[11px] text-muted-foreground transition-colors group-hover:text-accent">Enter →</span>
    </Link>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  loading,
}: {
  icon: typeof Bookmark;
  label: string;
  value: number | string;
  loading?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div
        className="mt-3 text-4xl font-light tracking-tight text-foreground"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {loading ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : value}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-3">
      <div className="h-4 w-3/4 animate-pulse rounded bg-secondary" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-secondary" />
    </div>
  );
}

function Empty({
  icon: Icon,
  title,
  description,
  cta,
}: {
  icon: typeof Bookmark;
  title: string;
  description?: string;
  cta?: { label: string; to: string };
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      <Icon className="h-6 w-6 text-muted-foreground" />
      <div className="text-sm font-medium text-foreground">{title}</div>
      {description && <div className="text-xs text-muted-foreground">{description}</div>}
      {cta && (
        <Link
          to={cta.to}
          className="mt-3 inline-flex h-9 items-center rounded-full bg-foreground px-4 text-xs font-medium text-background"
        >
          {cta.label}
        </Link>
      )}
    </div>
  );
}
