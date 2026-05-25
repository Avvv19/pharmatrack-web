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
  const [coupon, setCoupon] = useState("");
  const [applied, setApplied] = useState<{ code: string; pct: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyCoupon = () => {
    const code = coupon.trim().toUpperCase();
    setError(null);
    if (!code) return;
    const promo = PROMOS[code];
    if (!promo) {
      setError(`Sorry — "${code}" isn't a valid coupon.`);
      setApplied(null);
      return;
    }
    setApplied({ code, ...promo });
    toast.success(`Coupon applied · ${promo.label}`);
  };

  const proBase = 9.99;
  const proDiscounted = applied ? proBase * (1 - applied.pct / 100) : proBase;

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

        {/* Coupon strip */}
        <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Tag className="h-3.5 w-3.5" />
            Have a coupon code?
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyCoupon()}
              placeholder="WELCOME20"
              className="h-10 flex-1 rounded-full border border-border bg-background px-4 text-sm uppercase tracking-wider outline-none focus:ring-2 focus:ring-foreground/15"
            />
            <button
              onClick={applyCoupon}
              className="inline-flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
            >
              Apply
            </button>
          </div>
          {applied && (
            <div className="mt-3 flex items-center justify-between rounded-lg bg-success/10 px-3 py-2 text-xs text-success">
              <span>
                <strong>{applied.code}</strong> · {applied.label}
              </span>
              <button
                onClick={() => {
                  setApplied(null);
                  setCoupon("");
                }}
                className="text-success/80 underline-offset-2 hover:underline"
              >
                Remove
              </button>
            </div>
          )}
          {error && <div className="mt-3 text-xs text-danger">{error}</div>}
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {tiers.map((t) => {
            const isPro = t.name === "Pro";
            const displayPrice =
              isPro && applied ? `$${proDiscounted.toFixed(2)}` : t.price;
            return (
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
                    {displayPrice}
                  </span>
                  <span className={`text-xs ${t.featured ? "text-background/60" : "text-muted-foreground"}`}>
                    {t.period}
                  </span>
                </div>
                {isPro && applied && (
                  <div className="mt-1 text-[11px] text-background/70">
                    <span className="line-through">${proBase.toFixed(2)}</span> · {applied.code} applied
                  </div>
                )}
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
            );
          })}
        </div>

        {/* Coming Soon */}
        <div className="mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
              On the roadmap
            </span>
            <h2 className="mt-3 text-balance text-3xl font-light tracking-tight md:text-4xl">
              Coming soon — and worth the wait.
            </h2>
            <p className="mt-4 text-sm text-muted-foreground">
              The two pillars that unlock the full Pro value. We're being deliberate so the
              numbers you see are the numbers you pay.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {comingSoon.map((c) => (
              <div
                key={c.name}
                className="relative overflow-hidden rounded-2xl border border-dashed border-border bg-card p-7"
              >
                <div className="absolute right-5 top-5 inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-accent">
                  <Clock className="h-3 w-3" />
                  Coming {c.eta}
                </div>
                <Sparkles className="h-5 w-5 text-accent" />
                <h3 className="mt-4 text-xl font-light tracking-tight">{c.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {c.description}
                </p>
                <button
                  type="button"
                  className="mt-5 inline-flex h-9 cursor-not-allowed items-center rounded-full border border-border px-4 text-xs font-medium text-muted-foreground"
                  disabled
                >
                  Notify me at launch
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Available today CTA */}
        <div className="mt-16 rounded-2xl border border-border bg-secondary/40 p-8 text-center">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Available today
          </div>
          <h3 className="mt-2 text-2xl font-light tracking-tight">
            Upload your prescription · check your insurance formulary
          </h3>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              to="/upload-prescription"
              className="inline-flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background hover:opacity-90"
            >
              Upload prescription
            </Link>
            <Link
              to="/formulary"
              className="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium hover:bg-secondary"
            >
              Check formulary
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
