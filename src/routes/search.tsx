import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { motion } from "framer-motion";
import { ArrowRight, Clock, Loader2, Pill, Search as SearchIcon, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { clearRecentDrugs, getRecentDrugs, type RecentDrug } from "@/lib/recent-searches";

const searchSchema = z.object({
  q: z.string().optional(),
  zip: z.string().optional(),
});

export const Route = createFileRoute("/search")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Search drug prices — PharmaTrack AI" },
      {
        name: "description",
        content:
          "Search 67,000+ pharmacies for the lowest prices on prescription drugs. Trust-scored results in real time.",
      },
    ],
  }),
  component: SearchPage,
});

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function SearchPage() {
  const navigate = useNavigate();
  const { q: initialQ, zip: initialZip } = Route.useSearch();
  const [query, setQuery] = useState(initialQ ?? "");
  const [zip, setZip] = useState(initialZip ?? "");
  const debouncedQuery = useDebounced(query, 200);

  // Update URL on search changes (debounced)
  useEffect(() => {
    navigate({
      to: "/search",
      search: { q: debouncedQuery || undefined, zip: zip || undefined },
      replace: true,
    });
  }, [debouncedQuery, zip, navigate]);

  const { data: drugs, isLoading } = useQuery({
    queryKey: ["drugs-search", debouncedQuery],
    queryFn: async () => {
      const term = debouncedQuery.trim();
      let q = supabase.from("drugs").select("*").order("generic_name").limit(40);
      if (term.length >= 1) {
        q = q.or(`generic_name.ilike.%${term}%,brand_name.ilike.%${term}%,therapeutic_class.ilike.%${term}%`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const popular = useMemo(
    () => ["atorvastatin", "metformin", "lisinopril", "levothyroxine", "ozempic", "eliquis"],
    [],
  );

  const [recent, setRecent] = useState<RecentDrug[]>([]);
  useEffect(() => {
    const sync = () => setRecent(getRecentDrugs());
    sync();
    window.addEventListener("pt:recent-drugs-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pt:recent-drugs-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="relative overflow-hidden border-b border-border/60">
        <div className="absolute inset-0 bg-grid opacity-[0.3] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]" />
        <div className="absolute inset-0 bg-radial-fade" />
        <div className="relative mx-auto max-w-5xl px-6 pb-12 pt-16">
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            Drug pricing search
          </span>
          <h1
            className="mt-3 text-balance text-5xl font-light leading-tight tracking-tight md:text-6xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            What are you paying for?
          </h1>

          <div className="mt-10 flex flex-col gap-3 rounded-2xl border border-border bg-card p-2 shadow-2xl shadow-foreground/[0.04] md:flex-row md:items-center">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Drug name or therapeutic class…"
                className="h-12 w-full rounded-xl bg-transparent pl-11 pr-4 text-base text-foreground outline-none placeholder:text-muted-foreground"
                autoFocus
              />
            </div>
            <div className="flex items-center gap-2 md:border-l md:border-border md:pl-2">
              <input
                value={zip}
                onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
                placeholder="ZIP"
                className="h-12 w-24 rounded-xl bg-transparent px-3 font-mono text-sm tracking-wider text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Popular:</span>
            {popular.map((p) => (
              <button
                key={p}
                onClick={() => setQuery(p)}
                className="rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground transition-colors hover:bg-secondary"
              >
                {p}
              </button>
            ))}
          </div>

          {recent.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Clock className="h-3 w-3" />
                Recent:
              </span>
              {recent.slice(0, 6).map((r) => (
                <Link
                  key={r.id}
                  to="/compare"
                  search={{ drug_id: r.id, zip: r.zip || zip || undefined }}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/5 px-3 py-1 text-xs text-foreground transition-colors hover:border-accent/60 hover:bg-accent/10"
                >
                  <span className="truncate max-w-[160px]">{r.name}</span>
                  {r.strength && (
                    <span className="font-mono text-[10px] text-muted-foreground">{r.strength}</span>
                  )}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => clearRecentDrugs()}
                aria-label="Clear recent searches"
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            </div>
          )}
        </div>
      </section>


      <section className="mx-auto max-w-5xl px-6 py-12">
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Searching…
          </div>
        ) : drugs && drugs.length > 0 ? (
          <>
            <div className="mb-6 text-xs text-muted-foreground">
              {drugs.length} {drugs.length === 1 ? "match" : "matches"}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {drugs.map((d, i) => (
                <motion.div
                  key={d.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(i * 0.02, 0.3) }}
                >
                  <Link
                    to="/compare"
                    search={{ drug_id: d.id, zip: zip || undefined }}
                    className="group flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-5 transition-all hover:border-accent/40 hover:shadow-lg hover:shadow-foreground/[0.04]"
                  >
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
                      <Pill className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="truncate text-base font-medium text-foreground">
                          {d.brand_name ?? d.generic_name}
                        </span>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                          {d.strength}
                        </span>
                      </div>
                      {d.brand_name && (
                        <div className="text-xs text-muted-foreground">
                          {d.generic_name}
                          {d.is_generic ? " · generic available" : ""}
                        </div>
                      )}
                      {d.therapeutic_class && (
                        <div className="mt-2 inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
                          {d.therapeutic_class}
                        </div>
                      )}
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                </motion.div>
              ))}
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <p className="text-sm text-muted-foreground">
              No drugs match "{debouncedQuery}". Try a generic name or therapeutic class.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
