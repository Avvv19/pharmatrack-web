import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, type Variants } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Lock,
  Pill,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingDown,
  Users,
} from "lucide-react";
import { useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PharmaTrack AI — The Bloomberg Terminal for Drug Pricing" },
      {
        name: "description",
        content:
          "Compare real US drug prices across pharmacies in real time. Trust-scored data, AI-explained pricing, HIPAA-native compliance.",
      },
      {
        property: "og:title",
        content: "PharmaTrack AI — The Bloomberg Terminal for Drug Pricing",
      },
      {
        property: "og:description",
        content:
          "Real-time pharmaceutical pricing intelligence for patients, pharmacies, and health systems.",
      },
    ],
  }),
  component: LandingPage,
});

const fade: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main>
        <Hero />
        <StatsStrip />
        <TierSection />
        <TrustBadgesRow />
        <SocialProof />
        <FAQ />
        <CTASection />
      </main>
      <SiteFooter />
    </div>
  );
}

/* ---------------- Hero ---------------- */
function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border/60">
      <div className="absolute inset-0 bg-grid opacity-[0.35] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]" />
      <div className="absolute inset-0 bg-radial-fade" />

      <div className="relative mx-auto max-w-7xl px-6 pb-24 pt-20 md:pt-28">
        <motion.div
          variants={fade}
          initial="hidden"
          animate="show"
          custom={0}
          className="mx-auto flex max-w-fit items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur"
        >
          <span className="inline-flex h-1.5 w-1.5 rounded-full bg-success" />
          <span>Live across 50 states · 67,000+ pharmacies indexed</span>
        </motion.div>

        <motion.h1
          variants={fade}
          initial="hidden"
          animate="show"
          custom={1}
          className="mx-auto mt-8 max-w-5xl text-balance text-center text-5xl font-light leading-[1.05] tracking-tight md:text-7xl"
        >
          The <em className="font-normal italic text-accent">Bloomberg Terminal</em>
          <br />
          for drug pricing.
        </motion.h1>

        <motion.p
          variants={fade}
          initial="hidden"
          animate="show"
          custom={2}
          className="mx-auto mt-6 max-w-2xl text-balance text-center text-base leading-relaxed text-muted-foreground md:text-lg"
        >
          Deterministic price comparison across every major pharmacy chain. AI
          explanations grounded in real PBM contracts. HIPAA-native from day one —
          not bolted on later.
        </motion.p>

        <motion.div
          variants={fade}
          initial="hidden"
          animate="show"
          custom={3}
          className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <Link
            to="/"
            className="group inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
          >
            Compare prices free
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-border bg-card px-6 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            For pharmacies
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </motion.div>

        {/* Demo card */}
        <motion.div
          variants={fade}
          initial="hidden"
          animate="show"
          custom={4}
          className="mx-auto mt-20 max-w-4xl"
        >
          <DemoCard />
        </motion.div>
      </div>
    </section>
  );
}

function DemoCard() {
  const rows = [
    {
      pharmacy: "Costco Pharmacy",
      distance: "1.2 mi",
      price: "$12.40",
      change: "-38%",
      trust: { score: 0.92, label: "Highly Trusted", color: "success" as const },
    },
    {
      pharmacy: "Walmart",
      distance: "2.8 mi",
      price: "$18.99",
      change: "-12%",
      trust: { score: 0.84, label: "Highly Trusted", color: "success" as const },
    },
    {
      pharmacy: "Walgreens",
      distance: "0.6 mi",
      price: "$48.22",
      change: "+4%",
      trust: { score: 0.71, label: "Verified", color: "accent" as const },
    },
    {
      pharmacy: "CVS Pharmacy",
      distance: "0.9 mi",
      price: "$54.80",
      change: "+9%",
      trust: { score: 0.62, label: "Verified", color: "accent" as const },
    },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-foreground/[0.04]">
      <div className="flex items-center justify-between border-b border-border/80 bg-secondary/50 px-5 py-3">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          <Pill className="h-3.5 w-3.5" />
          Atorvastatin 20mg · 30 tablets · ZIP 94110
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
          <span className="font-mono">live</span>
        </div>
      </div>
      <div className="divide-y divide-border/60">
        {rows.map((row, i) => (
          <div
            key={row.pharmacy}
            className="grid grid-cols-12 items-center gap-4 px-5 py-4 transition-colors hover:bg-secondary/40"
          >
            <div className="col-span-5 md:col-span-4">
              <div className="text-sm font-medium text-foreground">{row.pharmacy}</div>
              <div className="text-xs text-muted-foreground">{row.distance}</div>
            </div>
            <div className="col-span-4 md:col-span-4">
              <TrustBadge label={row.trust.label} color={row.trust.color} score={row.trust.score} />
            </div>
            <div className="col-span-3 md:col-span-4 text-right">
              <div
                className={`font-mono text-base font-medium tabular-nums ${
                  i === 0 ? "text-success" : "text-foreground"
                }`}
              >
                {row.price}
              </div>
              <div
                className={`text-xs tabular-nums ${
                  row.change.startsWith("-") ? "text-success" : "text-muted-foreground"
                }`}
              >
                {row.change} 90d
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TrustBadge({
  label,
  color,
  score,
}: {
  label: string;
  color: "success" | "accent" | "warning";
  score: number;
}) {
  const palette = {
    success: "bg-success/10 text-success border-success/20",
    accent: "bg-accent/10 text-accent border-accent/20",
    warning: "bg-warning/10 text-warning border-warning/20",
  }[color];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${palette}`}
    >
      <ShieldCheck className="h-3 w-3" />
      {label}
      <span className="font-mono opacity-60">· {score.toFixed(2)}</span>
    </span>
  );
}

/* ---------------- Stats Strip ---------------- */
function StatsStrip() {
  const stats = [
    { value: "$1,847", label: "Avg annual savings", sub: "per patient on chronic meds" },
    { value: "2.4M", label: "Price comparisons", sub: "run in the last 30 days" },
    { value: "67k+", label: "Pharmacies indexed", sub: "across 50 US states" },
    { value: "0.84", label: "Mean trust score", sub: "across published prices" },
  ];
  return (
    <section className="border-b border-border/60 bg-secondary/40">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-6 py-14 md:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            variants={fade}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-80px" }}
            custom={i}
          >
            <div
              className="text-4xl font-light tracking-tight text-foreground md:text-5xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {s.value}
            </div>
            <div className="mt-2 text-sm font-medium text-foreground">{s.label}</div>
            <div className="text-xs text-muted-foreground">{s.sub}</div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Tier Section ---------------- */
function TierSection() {
  const tiers = [
    {
      icon: Users,
      tag: "For patients",
      title: "Never overpay at the pharmacy again.",
      bullets: [
        "Compare cash, insurance, and coupon prices side-by-side",
        "Get alerts when your prescription drops below your threshold",
        "AI explains why one pharmacy is $48 and another is $12",
      ],
      cta: "Start saving",
    },
    {
      icon: Building2,
      tag: "For pharmacies",
      title: "Win the 3-mile radius around your store.",
      bullets: [
        "Live competitor pricing for your top 50 SKUs",
        "Demand forecasts and recommended price adjustments",
        "Margin analytics with PBM spread visibility",
      ],
      cta: "See the console",
    },
    {
      icon: Stethoscope,
      tag: "For employers & payers",
      title: "Audit your PBM. Find the spread.",
      bullets: [
        "Upload claims, get a contracted-vs-market spread report",
        "Therapeutic substitution opportunities with citation trails",
        "Enterprise API with SOC 2 controls and BAA",
      ],
      cta: "Talk to sales",
    },
  ];

  return (
    <section className="border-b border-border/60">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <motion.div
          variants={fade}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            Three sides of the same market
          </span>
          <h2 className="mt-4 text-balance text-4xl font-light leading-tight tracking-tight md:text-5xl">
            Built for everyone hurt by{" "}
            <em className="italic text-accent">opaque drug pricing</em>.
          </h2>
        </motion.div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {tiers.map((tier, i) => (
            <motion.div
              key={tier.tag}
              variants={fade}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "-80px" }}
              custom={i}
              className="group relative flex flex-col rounded-2xl border border-border bg-card p-8 transition-all hover:border-accent/40 hover:shadow-xl hover:shadow-foreground/[0.04]"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-foreground text-background">
                <tier.icon className="h-5 w-5" strokeWidth={2} />
              </span>
              <div className="mt-6 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {tier.tag}
              </div>
              <h3 className="mt-2 text-2xl font-medium leading-tight tracking-tight text-foreground">
                {tier.title}
              </h3>
              <ul className="mt-6 flex-1 space-y-3">
                {tier.bullets.map((b) => (
                  <li key={b} className="flex gap-2.5 text-sm leading-relaxed text-foreground/80">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    {b}
                  </li>
                ))}
              </ul>
              <Link
                to="/"
                className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors hover:text-foreground"
              >
                {tier.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Trust Badges ---------------- */
function TrustBadgesRow() {
  const items = [
    { icon: ShieldCheck, label: "HIPAA-ready", sub: "BAA available" },
    { icon: Lock, label: "AES-256 at rest", sub: "TLS 1.3 in transit" },
    { icon: CheckCircle2, label: "SOC 2 Type II", sub: "in progress, Q2" },
    { icon: Sparkles, label: "AI with citations", sub: "every output grounded" },
    { icon: TrendingDown, label: "Immutable audit", sub: "hash-chained ledger" },
  ];
  return (
    <section className="border-b border-border/60 bg-secondary/30">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-6 px-6 py-12 md:grid-cols-5">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-3">
            <item.icon className="h-5 w-5 text-accent" />
            <div>
              <div className="text-sm font-medium text-foreground">{item.label}</div>
              <div className="text-xs text-muted-foreground">{item.sub}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Social Proof ---------------- */
function SocialProof() {
  const quotes = [
    {
      quote:
        "Finally a pricing tool that doesn't just scrape coupons. The trust score gave us the confidence to publish results to our member portal.",
      name: "Director, Pharmacy Benefits",
      org: "Mid-market self-insured employer",
    },
    {
      quote:
        "We saw the Walmart down the street undercutting our top 10 SKUs by 22%. We adjusted the next morning. Foot traffic recovered in two weeks.",
      name: "Owner",
      org: "Independent retail pharmacy, AZ",
    },
    {
      quote:
        "The AI explanations cite the actual PBM contract clauses. That's the difference between a coupon site and an intelligence platform.",
      name: "Health policy researcher",
      org: "R1 university",
    },
  ];
  return (
    <section className="border-b border-border/60">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            Trusted by operators
          </span>
          <h2 className="mt-4 text-balance text-4xl font-light tracking-tight md:text-5xl">
            What people are saying.
          </h2>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {quotes.map((q, i) => (
            <motion.figure
              key={i}
              variants={fade}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "-80px" }}
              custom={i}
              className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-7"
            >
              <blockquote
                className="text-lg leading-relaxed text-foreground"
                style={{ fontFamily: "var(--font-display)" }}
              >
                "{q.quote}"
              </blockquote>
              <figcaption className="mt-auto border-t border-border/60 pt-5 text-xs">
                <div className="font-medium text-foreground">{q.name}</div>
                <div className="text-muted-foreground">{q.org}</div>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- FAQ ---------------- */
function FAQ() {
  const items = [
    {
      q: "Where does your pricing data come from?",
      a: "We aggregate from direct partner pharmacy feeds, CMS NADAC, state Medicaid disclosures, and licensed PBM contract data. Every price is stamped with a trust score combining source reliability, freshness, and confidence — and that score is shown to you on every result.",
    },
    {
      q: "Is this HIPAA compliant?",
      a: "Yes — HIPAA-native from day one. We sign Business Associate Agreements with covered entities, store all PHI encrypted at rest with AES-256, never log PHI to third-party observability, and maintain a hash-chained immutable audit ledger of every access.",
    },
    {
      q: "How is this different from GoodRx?",
      a: "GoodRx is a coupon distribution business. We're a deterministic pricing intelligence engine — cash, insurance, and coupon prices together, with PBM spread modeling, demand forecasts, and AI explanations grounded in real contract data. No black-box hallucinations.",
    },
    {
      q: "Do you have an API?",
      a: "Yes. Our enterprise REST API supports price lookups, comparisons, trust-scored historicals, and AI-generated explanations with full citation chains. Includes scoped API keys, usage quotas, SLA, and an OpenAPI 3.1 spec.",
    },
    {
      q: "How accurate are the prices I see?",
      a: "Every price displays a trust score from 0 to 1 — combining source confidence, source reliability, and time-decay freshness. We hide anything below 0.3 entirely. Scores 0.3–0.6 show 'Verify Before Use'. Scores above 0.8 are highly trusted and verified within 24 hours.",
    },
  ];
  return (
    <section className="border-b border-border/60 bg-secondary/30">
      <div className="mx-auto grid max-w-7xl gap-16 px-6 py-24 md:grid-cols-[1fr_1.4fr]">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            Frequently asked
          </span>
          <h2 className="mt-4 text-balance text-4xl font-light leading-tight tracking-tight md:text-5xl">
            Answers, with sources.
          </h2>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">
            More questions? Reach our team — we typically reply within a business day.
          </p>
        </div>
        <div className="divide-y divide-border border-y border-border">
          {items.map((it, i) => (
            <FAQItem key={i} q={it.q} a={it.a} defaultOpen={i === 0} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQItem({ q, a, defaultOpen }: { q: string; a: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="py-5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start justify-between gap-6 text-left"
      >
        <span className="text-base font-medium text-foreground md:text-lg">{q}</span>
        <ChevronDown
          className={`mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{a}</p>
      )}
    </div>
  );
}

/* ---------------- CTA ---------------- */
function CTASection() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-grid opacity-[0.3] [mask-image:radial-gradient(ellipse_50%_70%_at_50%_50%,black,transparent)]" />
      <div className="relative mx-auto max-w-4xl px-6 py-28 text-center">
        <h2 className="text-balance text-5xl font-light leading-[1.05] tracking-tight md:text-6xl">
          Stop guessing what your <em className="italic text-accent">prescription</em>{" "}
          should cost.
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground">
          Free to compare. Free to set alerts. Pro unlocks unlimited tracking, AI
          explanations, and the savings dashboard.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/"
            className="group inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-7 text-sm font-medium text-background transition-opacity hover:opacity-90"
          >
            Get started free
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/pricing"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-border bg-card px-7 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            View pricing
          </Link>
        </div>
      </div>
    </section>
  );
}
