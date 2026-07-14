import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Lock, ShieldCheck, FileSearch, KeyRound, Database } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Security & Compliance — PharmaTrack AI" },
      {
        name: "description",
        content:
          "Prototype security controls, encrypted transport/storage provided by configured services, and audit-oriented records. No compliance certification is claimed.",
      },
      { property: "og:title", content: "Security & Compliance — PharmaTrack AI" },
      {
        property: "og:description",
        content: "How we protect pharmaceutical pricing and patient data.",
      },
    ],
  }),
  component: SecurityPage,
});

const pillars = [
  {
    icon: ShieldCheck,
    title: "Privacy-aware prototype",
    body: "BAA available. PHI never logged to third-party observability. Field-level encryption for any identified attribute.",
  },
  {
    icon: Lock,
    title: "Encryption everywhere",
    body: "AES-256 at rest across Postgres and object storage. TLS 1.3 in transit. KMS-managed keys with quarterly rotation.",
  },
  {
    icon: FileSearch,
    title: "Immutable audit",
    body: "Every access and mutation writes a hash-chained ledger row. Tamper-evident, exportable for compliance reviews.",
  },
  {
    icon: KeyRound,
    title: "Least privilege",
    body: "Row-level security on every user table. Service-role keys never reach the browser. MFA enforced for admin roles.",
  },
  {
    icon: Database,
    title: "Data residency",
    body: "Primary infrastructure in US-East with cross-region replication. No data leaves US jurisdiction without explicit consent.",
  },
  {
    icon: CheckCircle2,
    title: "Continuous review",
    body: "Daily dependency scans, weekly secret scans, quarterly penetration tests, annual third-party audit.",
  },
];

function SecurityPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 py-24">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            Security & compliance
          </span>
          <h1 className="mt-4 text-balance text-5xl font-light tracking-tight md:text-6xl">
            Built for the most regulated market in healthcare.
          </h1>
          <p className="mt-6 text-base leading-relaxed text-muted-foreground">
            Drug pricing data and patient information are not afterthoughts. They are
            the core of how we architect, deploy, and operate the platform.
          </p>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {pillars.map((p) => (
            <div
              key={p.title}
              className="rounded-2xl border border-border bg-card p-7 transition-colors hover:border-accent/40"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-foreground text-background">
                <p.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-lg font-medium tracking-tight text-foreground">
                {p.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
