import { Link } from "@tanstack/react-router";
import { Logo } from "./logo";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Drug search", href: "/search" },
      { label: "Price comparison", href: "/compare" },
      { label: "Pharmacy console", href: "/pharmacy" },
      { label: "Enterprise API", href: "/api" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Security", href: "/security" },
      { label: "Sign in", href: "/auth" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
      { label: "HIPAA notice", href: "/hipaa" },
      { label: "Data sources", href: "/data-sources" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 bg-background">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          <div className="col-span-2">
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Real-time pharmaceutical pricing intelligence with deterministic trust
              scoring, AI explanations, and privacy-aware prototype controls.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4
                className="mb-4 text-xs font-medium uppercase tracking-wider text-muted-foreground"
                style={{ fontFamily: "var(--font-sans)", letterSpacing: "0.08em" }}
              >
                {col.title}
              </h4>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.href}
                      className="text-sm text-foreground/80 transition-colors hover:text-accent"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-8 text-xs text-muted-foreground md:flex-row md:items-center">
          <p>© {new Date().getFullYear()} PharmaTrack AI, Inc. All rights reserved.</p>
          <p className="font-mono tracking-wide">
            HIPAA-ready · SOC 2 in progress · AES-256 at rest
          </p>
        </div>
      </div>
    </footer>
  );
}
