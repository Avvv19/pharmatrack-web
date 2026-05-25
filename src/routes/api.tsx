import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/api")({
  head: () => ({
    meta: [
      { title: "Enterprise API — PharmaTrack AI" },
      {
        name: "description",
        content:
          "REST API for drug pricing, trust scoring, and AI explanations. OpenAPI 3.1, scoped keys, BAA available.",
      },
      { property: "og:title", content: "Enterprise API — PharmaTrack AI" },
      {
        property: "og:description",
        content: "The drug pricing API built for health systems, payers, and partners.",
      },
    ],
  }),
  component: ApiPage,
});

const snippet = `curl https://api.pharmatrack.ai/v1/prices/compare \\
  -H "Authorization: Bearer $PHARMATRACK_KEY" \\
  -d '{
    "ndc": "00071015523",
    "zip": "94110",
    "radius_miles": 5
  }'`;

const response = `{
  "drug": { "generic": "atorvastatin", "strength": "20mg" },
  "results": [
    {
      "pharmacy": "Costco Pharmacy",
      "distance_mi": 1.2,
      "price_cash": 12.40,
      "trust_score": 0.92,
      "verified_at": "2026-05-25T11:04:00Z"
    }
  ],
  "explanation": {
    "summary": "Costco's cash price is 74% below the area median...",
    "citations": [
      { "source": "CMS NADAC", "date": "2026-05-12" }
    ]
  }
}`;

function ApiPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 py-24">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            Enterprise API
          </span>
          <h1 className="mt-4 text-balance text-5xl font-light leading-tight tracking-tight md:text-6xl">
            Drop drug pricing intelligence into your stack.
          </h1>
          <p className="mt-6 text-base leading-relaxed text-muted-foreground">
            REST endpoints for price comparison, historicals, trust scoring, and AI
            explanations. OpenAPI 3.1 spec, scoped API keys, BAA available.
          </p>
        </div>

        <div className="mt-16 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-foreground p-1">
            <div className="flex items-center justify-between px-4 py-2 text-[11px] font-mono text-background/60">
              <span>POST /v1/prices/compare</span>
              <span>request</span>
            </div>
            <pre className="overflow-auto rounded-xl bg-background/5 p-5 text-[13px] leading-relaxed text-background">
              <code style={{ fontFamily: "var(--font-mono)" }}>{snippet}</code>
            </pre>
          </div>
          <div className="rounded-2xl border border-border bg-card p-1">
            <div className="flex items-center justify-between px-4 py-2 text-[11px] font-mono text-muted-foreground">
              <span>200 OK</span>
              <span>response</span>
            </div>
            <pre className="overflow-auto rounded-xl bg-secondary/60 p-5 text-[13px] leading-relaxed text-foreground">
              <code style={{ fontFamily: "var(--font-mono)" }}>{response}</code>
            </pre>
          </div>
        </div>

        <div className="mt-12">
          <Link
            to="/pricing"
            className="inline-flex h-11 items-center rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
          >
            See enterprise pricing
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
