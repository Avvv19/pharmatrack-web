import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Database, Shield, Clock, ExternalLink } from "lucide-react";

export const Route = createFileRoute("/data-sources")({
  head: () => ({
    meta: [
      { title: "Data sources & methodology — PharmaTrack AI" },
      {
        name: "description",
        content:
          "Where our drug pricing, pharmacy, and formulary data comes from. Refresh cadence, licensing, and how trust scores are computed.",
      },
      { property: "og:title", content: "Data sources & methodology — PharmaTrack AI" },
      {
        property: "og:description",
        content:
          "Full provenance of every dataset behind PharmaTrack AI — CMS NADAC, FDA NDC, NPPES, RxNorm, partner feeds.",
      },
      { property: "og:type", content: "article" },
      { name: "robots", content: "index,follow" },
    ],
  }),
  component: DataSourcesPage,
});

type Source = {
  name: string;
  what: string;
  cadence: string;
  url: string;
  license: string;
  status: "live" | "weekly" | "planned";
};

const sources: Source[] = [
  {
    name: "CMS NADAC",
    what: "National Average Drug Acquisition Cost — wholesale baseline by NDC.",
    cadence: "Weekly",
    url: "https://data.medicaid.gov/dataset/dfr3-7niq",
    license: "Public domain (CMS)",
    status: "weekly",
  },
  {
    name: "FDA NDC Directory",
    what: "Authoritative drug identifiers, dosage forms, manufacturers.",
    cadence: "Monthly",
    url: "https://www.fda.gov/drugs/drug-approvals-and-databases/national-drug-code-directory",
    license: "Public domain (FDA)",
    status: "live",
  },
  {
    name: "RxNorm (NLM)",
    what: "Normalized drug names + therapeutic equivalence (CUI mapping).",
    cadence: "Monthly",
    url: "https://www.nlm.nih.gov/research/umls/rxnorm/",
    license: "UMLS — free with attribution",
    status: "live",
  },
  {
    name: "NPPES NPI Registry",
    what: "Pharmacy NPI, taxonomy, address, status — per-ZIP lookups.",
    cadence: "On-demand (API)",
    url: "https://npiregistry.cms.hhs.gov/",
    license: "Public domain (CMS)",
    status: "planned",
  },
  {
    name: "Medicare Part D Plan Finder",
    what: "Plan tier structures and formulary placement.",
    cadence: "Annual (plan year)",
    url: "https://www.medicare.gov/plan-compare/",
    license: "Public domain (CMS)",
    status: "planned",
  },
  {
    name: "Direct pharmacy feeds",
    what: "Cash prices and coupon-adjusted prices from partner pharmacies.",
    cadence: "Hourly to daily",
    url: "/api",
    license: "Partner agreements",
    status: "live",
  },
  {
    name: "Transparent online pharmacies",
    what: "Cost Plus Drugs, Marley Drug, Honeybee Health — published cash prices.",
    cadence: "Daily (when permitted)",
    url: "https://costplusdrugs.com",
    license: "Public web data, robots.txt-respecting",
    status: "planned",
  },
];

const statusBadge: Record<Source["status"], { label: string; cls: string }> = {
  live: { label: "Live", cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  weekly: { label: "Weekly sync", cls: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
  planned: { label: "Planned", cls: "bg-muted text-muted-foreground" },
};

function DataSourcesPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-6 pb-24 pt-16">
        <div className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Methodology
        </div>
        <h1
          className="mt-3 text-5xl font-light leading-[1.05] tracking-tight md:text-6xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Where our data comes from
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
          We publish every source we use, when it last refreshed, and how we
          combine them into a trust-scored price. If a number on this site
          can't be traced back to a public dataset or a named partner feed,
          it's a bug — please report it.
        </p>

        {/* Sources grid */}
        <h2
          className="mt-16 text-2xl font-medium tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Datasets
        </h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {sources.map((s) => {
            const isExternal = s.url.startsWith("http");
            return (
              <div
                key={s.name}
                className="flex flex-col rounded-lg border border-border/60 bg-card p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-accent" />
                    <h3 className="text-base font-medium text-foreground">{s.name}</h3>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${statusBadge[s.status].cls}`}
                  >
                    {statusBadge[s.status].label}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{s.what}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3 w-3" />
                    {s.cadence}
                  </span>
                  <span>{s.license}</span>
                </div>
                <div className="mt-4">
                  {isExternal ? (
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent transition-opacity hover:opacity-80"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <Link
                      to={s.url}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent transition-opacity hover:opacity-80"
                    >
                      Learn more
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Trust score methodology */}
        <h2
          className="mt-20 text-2xl font-medium tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          How trust scores work
        </h2>
        <div className="mt-6 rounded-lg border border-border/60 bg-card p-6">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
            <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>
                Every price ships with a deterministic trust score from 0 to 1,
                computed as a weighted blend of three signals:
              </p>
              <ul className="space-y-1.5 pl-1">
                <li>
                  <span className="font-mono text-foreground">source_reliability</span> — how
                  consistently this feed has matched verified ground truth.
                </li>
                <li>
                  <span className="font-mono text-foreground">freshness_decay</span> — exponential
                  decay since the price was reported (7-day half-life).
                </li>
                <li>
                  <span className="font-mono text-foreground">verification</span> — boost when
                  the same price is corroborated by an independent feed within 24h.
                </li>
              </ul>
              <p>
                Trust scores are recomputed on every read. The formula and code
                are open in our docs — no black-box ranking.
              </p>
            </div>
          </div>
        </div>

        {/* Anti-claims */}
        <div className="mt-12 rounded-lg border border-amber-500/30 bg-amber-500/5 p-5 text-xs leading-relaxed text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">What we don't do:</span>{" "}
            we don't sell user data, we don't take referral fees from
            pharmacies, and we don't hide a pharmacy from results because
            they didn't pay us. Pricing is the product, not the placement.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
