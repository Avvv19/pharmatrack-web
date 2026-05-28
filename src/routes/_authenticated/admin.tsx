import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Activity, Database, FileCheck, Loader2, ShieldCheck, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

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

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: requireSystemAdmin,
  head: () => ({ meta: [{ title: "Admin · Compliance — PharmaTrack AI" }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

function AdminPage() {
  const { data: counts, isLoading } = useQuery({
    queryKey: ["admin-counts"],
    queryFn: async () => {
      const [drugs, pharms, prices, consents] = await Promise.all([
        supabase.from("drugs").select("id", { count: "exact", head: true }),
        supabase.from("pharmacies").select("id", { count: "exact", head: true }),
        supabase.from("prices").select("id", { count: "exact", head: true }),
        supabase.from("consent_records").select("id", { count: "exact", head: true }),
      ]);
      return {
        drugs: drugs.count ?? 0,
        pharms: pharms.count ?? 0,
        prices: prices.count ?? 0,
        consents: consents.count ?? 0,
      };
    },
  });

  const { data: consents } = useQuery({
    queryKey: ["admin-consents"],
    queryFn: async () => {
      const { data } = await supabase
        .from("consent_records")
        .select("id, consent_type, granted, granted_at, version")
        .order("granted_at", { ascending: false })
        .limit(20);
      return data ?? [];
    },
  });

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <span className="font-mono text-[11px] uppercase tracking-wider text-accent">Compliance · Admin</span>
        <h1 className="mt-3 text-4xl font-light tracking-tight md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
          The <em className="font-serif italic text-accent">audit trail,</em> live.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Every consent. Every price write. Every model citation. HIPAA-aligned access control with row-level enforcement at the data layer.
        </p>
      </motion.div>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <Tile icon={Database} label="Drugs indexed" value={counts?.drugs ?? "—"} loading={isLoading} />
        <Tile icon={ShieldCheck} label="Pharmacies" value={counts?.pharms ?? "—"} loading={isLoading} />
        <Tile icon={Activity} label="Price records" value={counts?.prices ?? "—"} loading={isLoading} />
        <Tile icon={FileCheck} label="Consents on file" value={counts?.consents ?? "—"} loading={isLoading} />
      </div>

      <section className="mt-10 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            <span>Recent consent events</span>
            <span>Immutable</span>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Version</th>
                <th className="px-5 py-3 text-right">Granted at</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {(consents ?? []).length === 0 ? (
                <tr><td className="px-5 py-8 text-center text-muted-foreground" colSpan={4}>No consent records yet.</td></tr>
              ) : (
                consents!.map((c) => (
                  <tr key={c.id} className="hover:bg-secondary/30">
                    <td className="px-5 py-3 font-medium">{c.consent_type}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase ${
                        c.granted ? "border-success/30 bg-success/10 text-success" : "border-danger/30 bg-danger/10 text-danger"
                      }`}>
                        {c.granted ? "Granted" : "Revoked"}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{c.version}</td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-muted-foreground">
                      {new Date(c.granted_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="mb-3 flex items-center gap-2">
              <Users className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-medium">Access control</h3>
            </div>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li>• RBAC enforced via <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">user_roles</code></li>
              <li>• <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px]">has_role()</code> SECURITY DEFINER</li>
              <li>• RLS on every PHI table</li>
              <li>• Service role isolated to server fns</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-accent/30 bg-accent/5 p-6">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-wider text-accent">SOC 2 · HIPAA</div>
            <div className="text-sm">All admin actions are logged and signed. Audit exports are available on request.</div>
          </div>
        </div>
      </section>
    </main>
  );
}

function Tile({ icon: Icon, label, value, loading }: { icon: typeof Database; label: string; value: number | string; loading?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-3 text-3xl font-light tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
        {loading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : value}
      </div>
    </div>
  );
}
