import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Clock, Sparkles, Tag } from "lucide-react";
import { useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { toast } from "sonner";

// Promo codes (demo) — real impl validates server-side.
const PROMOS: Record<string, { pct: number; label: string }> = {
  WELCOME20: { pct: 20, label: "20% off first 3 months" },
  STUDENT50: { pct: 50, label: "50% student discount" },
  LAUNCH10: { pct: 10, label: "10% launch promo" },
};

const comingSoon = [
  {
    name: "Real-time live prices",
    eta: "Q3 2026",
    description:
      "Direct partner feeds from GoodRx, RxSaver and NADAC with sub-hour refresh on every SKU.",
  },
  {
    name: "Smart price-drop alerts",
    eta: "Q3 2026",
    description:
      "Email + SMS the moment any nearby pharmacy crosses your threshold — including coupon stacking.",
  },
];

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — PharmaTrack AI" },
      {
        name: "description",
        content:
          "Free to compare drug prices. Pro for unlimited alerts and AI explanations. Pharmacy and Enterprise plans for B2B.",
      },
      { property: "og:title", content: "Pricing — PharmaTrack AI" },
      {
        property: "og:description",
        content: "Simple, transparent pricing for patients, pharmacies, and payers.",
      },
    ],
  }),
  component: PricingPage,
});

const tiers = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Compare prices and save on your own prescriptions.",
    cta: "Start free",
    features: [
      "Unlimited price comparisons",
      "Up to 3 active price alerts",
      "Basic trust scoring",
      "Email support",
    ],
  },
  {
    name: "Pro",
    price: "$9.99",
    period: "per month",
    description: "Unlimited tracking, AI explanations, and savings analytics.",
    cta: "Start 14-day trial",
    featured: true,
    features: [
      "Everything in Free",
      "Unlimited price alerts",
      "AI explanation of every price",
      "90-day price history charts",
      "Savings tracker & exports",
      "Priority support",
    ],
  },
  {
    name: "Pharmacy",
    price: "$249",
    period: "per location / month",
    description: "Competitor intelligence and demand forecasting.",
    cta: "Book a demo",
    features: [
      "Live competitor pricing (3-mi radius)",
      "Top-SKU margin analytics",
      "Demand forecasts (Prophet ML)",
      "Pricing recommendations",
      "Multi-location console",
      "Slack & email alerts",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "annual contract",
    description: "API access, PBM audits, and BAA.",
    cta: "Talk to sales",
    features: [
      "Full REST API + OpenAPI 3.1",
      "PBM spread audit reports",
      "BAA + SOC 2 documentation",
      "SLA and dedicated success",
      "SSO, audit log export",
      "Up to 10M API calls / mo",
    ],
  },
];

function PricingPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            Pricing
          </span>
          <h1 className="mt-4 text-balance text-5xl font-light leading-tight tracking-tight md:text-6xl">
            Transparent pricing for a market that isn't.
          </h1>
          <p className="mt-6 text-base leading-relaxed text-muted-foreground">
            Start free. Upgrade when you need more. No hidden fees, no contracts on
            consumer plans.
          </p>
        </div>

        <div className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {tiers.map((t) => (
            <div
              key={t.name}
              className={`flex flex-col rounded-2xl border p-7 ${
                t.featured
                  ? "border-foreground bg-foreground text-background shadow-2xl"
                  : "border-border bg-card text-foreground"
              }`}
            >
              <div className="text-sm font-medium">{t.name}</div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span
                  className="text-4xl font-light tracking-tight"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {t.price}
                </span>
                <span className={`text-xs ${t.featured ? "text-background/60" : "text-muted-foreground"}`}>
                  {t.period}
                </span>
              </div>
              <p
                className={`mt-3 min-h-[3rem] text-sm leading-relaxed ${
                  t.featured ? "text-background/70" : "text-muted-foreground"
                }`}
              >
                {t.description}
              </p>

              <Link
                to="/"
                className={`mt-6 inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-medium transition-opacity ${
                  t.featured
                    ? "bg-background text-foreground hover:opacity-90"
                    : "bg-foreground text-background hover:opacity-90"
                }`}
              >
                {t.cta}
              </Link>

              <ul className="mt-8 space-y-3">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm">
                    <Check
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        t.featured ? "text-background" : "text-success"
                      }`}
                    />
                    <span className={t.featured ? "text-background/90" : "text-foreground/80"}>
                      {f}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
