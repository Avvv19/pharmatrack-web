import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type Check = { name: string; status: "pass" | "fail" | "warn" | "skip"; detail: string; expected: unknown; actual: unknown };
type Report = { summary: { total: number; pass: number; fail: number; warn: number; skip: number }; checks: Check[]; generated_at: string };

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

export const Route = createFileRoute("/_authenticated/admin/diagnostics")({
  beforeLoad: requireSystemAdmin,
  head: () => ({ meta: [{ title: "System Diagnostics — PharmaTrack AI" }, { name: "robots", content: "noindex" }] }),
  component: DiagnosticsPage,
});

const ICON: Record<Check["status"], string> = { pass: "✅", fail: "❌", warn: "⚠️", skip: "⏭️" };
const ROW_BG: Record<Check["status"], string> = {
  pass: "bg-emerald-500/5",
  fail: "bg-red-500/10",
  warn: "bg-amber-500/10",
  skip: "bg-muted/40",
};

function DiagnosticsPage() {
  const { data, isFetching, refetch, error } = useQuery<Report>({
    queryKey: ["system-diagnostics"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("system-diagnostics", { body: {} });
      if (error) throw error;
      return data as Report;
    },
    refetchOnWindowFocus: false,
  });

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="flex items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">Admin · Diagnostics</span>
          <h1 className="mt-3 text-4xl font-light tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
            System <em className="font-serif italic text-accent">diagnostics</em>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">One-shot build verification across 25 checks.</p>
        </div>
        <Button onClick={() => refetch()} disabled={isFetching} variant="outline">
          {isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Run again
        </Button>
      </div>

      {error && (
        <div className="mt-6 rounded-md border border-red-500/40 bg-red-500/10 p-4 text-sm">
          {(error as Error).message}
        </div>
      )}

      {data && (
        <>
          <div className="mt-6 grid grid-cols-5 gap-3">
            {(["total", "pass", "fail", "warn", "skip"] as const).map((k) => (
              <div key={k} className="rounded-md border border-border bg-card p-4">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</div>
                <div className="mt-1 text-3xl font-light">{data.summary[k]}</div>
              </div>
            ))}
          </div>

          <div className="mt-6 overflow-hidden rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 w-12"></th>
                  <th className="px-3 py-2">Check</th>
                  <th className="px-3 py-2">Detail</th>
                  <th className="px-3 py-2">Expected</th>
                  <th className="px-3 py-2">Actual</th>
                </tr>
              </thead>
              <tbody>
                {data.checks.map((c) => (
                  <tr key={c.name} className={`${ROW_BG[c.status]} border-t border-border align-top`}>
                    <td className="px-3 py-2 text-lg">{ICON[c.status]}</td>
                    <td className="px-3 py-2 font-mono text-xs">{c.name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.detail}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground max-w-[220px] truncate">{typeof c.expected === "object" ? JSON.stringify(c.expected) : String(c.expected)}</td>
                    <td className="px-3 py-2 font-mono text-[11px] max-w-[320px] truncate">{typeof c.actual === "object" ? JSON.stringify(c.actual) : String(c.actual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 text-[11px] text-muted-foreground">Generated at {data.generated_at}</div>

          <details className="mt-4">
            <summary className="cursor-pointer text-xs text-muted-foreground">Raw JSON</summary>
            <pre className="mt-2 overflow-auto rounded-md border border-border bg-card p-3 text-[11px]">{JSON.stringify(data, null, 2)}</pre>
          </details>
        </>
      )}
    </main>
  );
}
