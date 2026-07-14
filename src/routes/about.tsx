import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — PharmaTrack AI" },
      {
        name: "description",
        content:
          "We're building the pricing intelligence layer the US pharmaceutical market never had.",
      },
      { property: "og:title", content: "About — PharmaTrack AI" },
      {
        property: "og:description",
        content: "The story behind the Bloomberg Terminal for drug pricing.",
      },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-24">
        <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
          About
        </span>
        <h1 className="mt-4 text-5xl font-light tracking-tight md:text-6xl">
          The pricing layer the market never had.
        </h1>
        <div className="prose prose-neutral mt-10 max-w-none text-base leading-relaxed text-foreground/80">
          <p>
            People overpay for prescriptions by an estimated $200 billion every
            year. Not because the data doesn't exist — but because nobody has assembled
            it into a single trustworthy view.
          </p>
          <p className="mt-6">
            PharmaTrack AI is a deterministic pricing intelligence engine with an AI
            explanation layer on top — not the other way around. Trust scoring on every
            price. The prototype explores PBM spread modeling and privacy-aware controls without claiming verified market coverage or compliance certification.
          </p>
          <p className="mt-6">
            We're a team of pharmacists, ML engineers, and compliance veterans who got
            tired of black-box coupon apps. We're building the Bloomberg Terminal for
            this market — and shipping it to patients, pharmacies, and payers alike.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
