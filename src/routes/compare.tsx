import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, ArrowUpDown, Check, ChevronRight, Home, Loader2, MapPin, Pill, Plus, Search as SearchIcon, Share2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { TrustBadge } from "@/components/trust-badge";
import { SaveAlertActions } from "@/components/save-alert-actions";
import { getRecentDrugs, pushRecentDrug, type RecentDrug } from "@/lib/recent-searches";
import { formatPrice, getTrustTier } from "@/lib/trust";

const searchSchema = z.object({
  drug_id: z.string().uuid().optional(),
  zip: z.string().optional(),
  radius: z.coerce.number().min(5).max(250).optional(),
});

export const Route = createFileRoute("/compare")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Compare drug prices — PharmaTrack AI" },
      { name: "description", content: "Compare prices across pharmacies for any prescription." },
    ],
  }),
  component: ComparePage,
});

type SortKey = "price" | "trust" | "pharmacy";

function ComparePage() {
  const { drug_id, zip, radius } = Route.useSearch();
  const navigate = Route.useNavigate();
  const radiusMiles = radius ?? 25;
  const [sort, setSort] = useState<SortKey>("price");
  const [explainOpen, setExplainOpen] = useState(false);
  const [zipDraft, setZipDraft] = useState<string>(zip ?? "");
  const zipDraftValid = zipDraft === "" || /^\d{5}$/.test(zipDraft);

  // Recent drugs (for quick-compare tabs above the drug header).
  const [recent, setRecent] = useState<RecentDrug[]>([]);
  useEffect(() => {
    const sync = () => setRecent(getRecentDrugs());
    sync();
    window.addEventListener("pt:recent-drugs-changed", sync);
    return () => window.removeEventListener("pt:recent-drugs-changed", sync);
  }, []);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({
          title: drug?.brand_name ?? drug?.generic_name ?? "Drug pricing",
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard");
      }
    } catch {
      // user dismissed share sheet — no toast needed
    }
  };


  const { data: drug } = useQuery({
    queryKey: ["drug", drug_id],
    queryFn: async () => {
      if (!drug_id) return null;
      const { data, error } = await supabase.from("drugs").select("*").eq("id", drug_id).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!drug_id,
  });

  // Track recent search history (localStorage; survives sign-in/out).
  useEffect(() => {
    if (!drug || !drug_id) return;
    pushRecentDrug({
      id: drug_id,
      name: drug.brand_name ?? drug.generic_name ?? "Drug",
      strength: drug.strength,
      generic_name: drug.generic_name,
      zip: zip ?? null,
    });
  }, [drug, drug_id, zip]);



  // When a ZIP is set, use the radius RPC. Otherwise list all verified prices.
  const useRadius = !!zip && /^\d{5}$/.test(zip);

  const { data: rows, isLoading, error: rowsError } = useQuery({

    queryKey: ["prices", drug_id, useRadius ? zip : null, useRadius ? radiusMiles : null],
    queryFn: async () => {
      if (!drug_id) return [];
      if (useRadius) {
        const { data, error } = await supabase.rpc("prices_near_zip", {
          p_drug_id: drug_id,
          p_zip: zip!,
          p_radius_miles: radiusMiles,
        });
        if (error) throw error;
        return (data ?? []).map((r) => ({
          id: r.price_id,
          price_cash: r.price_cash,
          price_insurance: r.price_insurance,
          price_coupon: r.price_coupon,
          trust_score: r.trust_score,
          reported_at: r.reported_at,
          verified: r.verified,
          distance_miles: Number(r.distance_miles ?? 0),
          pharmacies: {
            id: r.pharmacy_id,
            name: r.pharmacy_name,
            chain_name: r.chain_name,
            city: r.city,
            state: r.state,
            zip: r.zip,
            address: null,
          },
        }));
      }
      const { data, error } = await supabase
        .from("prices")
        .select(`
          id, price_cash, price_insurance, price_coupon, trust_score, reported_at, verified,
          pharmacies ( id, name, chain_name, city, state, zip, address )
        `)
        .eq("drug_id", drug_id)
        .order("price_cash", { ascending: true })
        .limit(50);
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, distance_miles: null as number | null }));
    },
    enabled: !!drug_id,
  });

  // Filter out below-threshold trust
  const visibleRows = useMemo(
    () => (rows ?? []).filter((r) => getTrustTier(r.trust_score as number | null) != null),
    [rows],
  );

  const sortedRows = useMemo(() => {
    const arr = [...visibleRows];
    arr.sort((a, b) => {
      if (sort === "price") return (Number(a.price_cash ?? 9999)) - (Number(b.price_cash ?? 9999));
      if (sort === "trust") return Number(b.trust_score ?? 0) - Number(a.trust_score ?? 0);
      return (a.pharmacies?.name ?? "").localeCompare(b.pharmacies?.name ?? "");
    });
    return arr;
  }, [visibleRows, sort]);

  const cheapest = sortedRows[0];
  const priciest = useMemo(() => {
    const withPrice = visibleRows.filter((r) => Number(r.price_cash ?? 0) > 0);
    if (!withPrice.length) return null;
    return withPrice.reduce((hi, r) =>
      Number(r.price_cash) > Number(hi.price_cash) ? r : hi
    );
  }, [visibleRows]);
  const savings = useMemo(() => {
    const lo = Number(cheapest?.price_cash ?? 0);
    const hi = Number(priciest?.price_cash ?? 0);
    return hi > lo && lo > 0 ? hi - lo : null;
  }, [cheapest, priciest]);
  const median = useMemo(() => {
    if (!visibleRows.length) return null;
    const sorted = [...visibleRows]
      .map((r) => Number(r.price_cash ?? 0))
      .filter((n) => n > 0)
      .sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? null;
  }, [visibleRows]);


  if (!drug_id) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-2xl px-6 py-24 text-center">
          <p className="text-muted-foreground">Pick a drug from search to compare prices.</p>
          <Link
            to="/search"
            className="mt-6 inline-flex h-11 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background"
          >
            Go to search
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Breadcrumb + back / search-more nav */}
      <nav
        aria-label="Breadcrumb"
        className="border-b border-border/60 bg-background"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3 text-xs">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <Home className="h-3.5 w-3.5" />
            Home
          </Link>
          <ChevronRight className="h-3 w-3 text-muted-foreground/60" />
          <Link
            to="/search"
            className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <SearchIcon className="h-3.5 w-3.5" />
            Search
          </Link>
          <ChevronRight className="h-3 w-3 text-muted-foreground/60" />
          <span className="truncate font-medium text-foreground">
            {drug?.brand_name ?? drug?.generic_name ?? "Drug"}
          </span>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
              aria-label="Share this comparison"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
            <Link
              to="/search"
              search={{ zip: zip || undefined }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to search
            </Link>
            <Link
              to="/search"
              search={{ zip: zip || undefined }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              Search another drug
            </Link>
          </div>
        </div>

        {/* Recent-drug quick-switch tabs */}
        {recent.length > 1 && (
          <div className="border-t border-border/40 bg-secondary/20">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-6 py-2 text-xs">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Compare:
              </span>
              {recent.slice(0, 6).map((r) => {
                const active = r.id === drug_id;
                return (
                  <Link
                    key={r.id}
                    to="/compare"
                    search={{ drug_id: r.id, zip: zip || r.zip || undefined, radius }}
                    className={`group inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors ${
                      active
                        ? "border-accent bg-accent/15 text-foreground"
                        : "border-border bg-card text-muted-foreground hover:border-accent/40 hover:text-foreground"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-accent" />}
                    <span className="truncate max-w-[140px]">{r.name}</span>
                    {r.strength && (
                      <span className="font-mono text-[10px] text-muted-foreground">{r.strength}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>





      {/* Drug header */}
      <section className="border-b border-border/60 bg-secondary/30">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-foreground text-background">
                  <Pill className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Pricing comparison
                  </div>
                  <h1
                    className="text-3xl font-medium tracking-tight md:text-4xl"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {drug?.brand_name ?? drug?.generic_name ?? "Drug"}
                    {drug?.strength && (
                      <span className="ml-2 text-base text-muted-foreground">{drug.strength}</span>
                    )}
                  </h1>
                </div>
              </div>
              {drug?.brand_name && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Generic: <span className="text-foreground">{drug.generic_name}</span>
                  {drug.therapeutic_class && (
                    <>
                      {" · "}
                      <span>{drug.therapeutic_class}</span>
                    </>
                  )}
                </p>
              )}
              <div className="mt-5">
                <SaveAlertActions drugId={drug_id} suggestedThreshold={median ?? undefined} />
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-8">
              <Stat label="Best price" value={formatPrice(Number(cheapest?.price_cash ?? null))} tone="success" />
              <Stat label="Highest price" value={formatPrice(Number(priciest?.price_cash ?? null))} tone="warning" />
              {savings != null && <Stat label="You could save" value={formatPrice(savings)} tone="success" />}
              <Stat label="Median nearby" value={formatPrice(median)} />
              <Stat label="Verified results" value={String(sortedRows.length)} />
              {zip && <Stat label="ZIP" value={zip} mono />}
            </div>
          </div>


          {/* Geo radius controls */}
          <div className="mt-6 rounded-xl border border-border bg-card p-3 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Search near
              </span>
              <input
                inputMode="numeric"
                pattern="\d{5}"
                maxLength={5}
                value={zipDraft}
                onChange={(e) => setZipDraft(e.target.value.replace(/\D/g, "").slice(0, 5))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && zipDraftValid && zipDraft.length === 5) {
                    navigate({
                      search: (prev: Record<string, unknown>) => ({ ...prev, zip: zipDraft }),
                      replace: true,
                    });
                  }
                }}
                placeholder="ZIP"
                aria-invalid={!zipDraftValid}
                aria-label="5-digit ZIP code"
                className={`h-9 w-24 rounded-lg border bg-background px-3 font-mono text-sm tracking-wider outline-none focus:border-accent ${
                  zipDraftValid ? "border-border" : "border-destructive"
                }`}
              />
              <span className="text-xs text-muted-foreground">within</span>
              <select
                value={String(radiusMiles)}
                onChange={(e) =>
                  navigate({
                    search: (prev: Record<string, unknown>) => ({ ...prev, radius: Number(e.target.value) }),
                    replace: true,
                  })
                }
                className="h-9 rounded-lg border border-border bg-background px-2 text-sm outline-none focus:border-accent"
              >
                {[5, 10, 25, 50, 100, 250].map((m) => (
                  <option key={m} value={m}>
                    {m} mi
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={zipDraft.length !== 5 || !zipDraftValid || (isLoading && useRadius && zip === zipDraft)}
                onClick={() => {
                  if (!zipDraftValid || zipDraft.length !== 5) return;
                  navigate({
                    search: (prev: Record<string, unknown>) => ({ ...prev, zip: zipDraft }),
                    replace: true,
                  });
                }}
                aria-label="Search pharmacies near ZIP"
                className="group inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-semibold tracking-wide text-accent-foreground shadow-sm ring-1 ring-accent/40 transition-all duration-200 ease-out hover:shadow-md hover:ring-accent/60 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:ring-border disabled:shadow-none"
              >
                {isLoading && useRadius && zip === zipDraft ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Searching
                  </>
                ) : (
                  <>
                    <SearchIcon className="h-3.5 w-3.5 transition-transform duration-200 group-enabled:group-hover:scale-110" />
                    Search
                  </>
                )}
              </button>
              {zip && (
                <button
                  type="button"
                  onClick={() => {
                    setZipDraft("");
                    navigate({
                      search: (prev: Record<string, unknown>) => ({ ...prev, zip: undefined }),
                      replace: true,
                    });
                  }}
                  className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  Clear
                </button>
              )}
              {useRadius && (
                <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  Geo radius active · {sortedRows.length} result{sortedRows.length === 1 ? "" : "s"}
                </span>
              )}
            </div>
            {!zipDraftValid && (
              <p className="mt-2 text-xs text-destructive">Enter a 5-digit ZIP (e.g. 94114).</p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Coverage: 150+ verified pharmacies across 30+ US metros (NYC, LA, Chicago, Houston, Atlanta, Boston, Seattle, Miami, Denver, Phoenix and more). Outside these metros, results may be sparse — try a wider radius or clear the ZIP to see all pharmacies.
            </p>
          </div>



        </div>
      </section>

      {/* Results + AI panel */}
      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          {/* Results table */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border/80 bg-secondary/40 px-5 py-3">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
                live pricing · {sortedRows.length} results
              </div>
              <div className="flex items-center gap-1 text-[11px]">
                <SortButton active={sort === "price"} onClick={() => setSort("price")}>
                  Price
                </SortButton>
                <SortButton active={sort === "trust"} onClick={() => setSort("trust")}>
                  Trust
                </SortButton>
                <SortButton active={sort === "pharmacy"} onClick={() => setSort("pharmacy")}>
                  Pharmacy
                </SortButton>
              </div>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {useRadius ? `Searching within ${radiusMiles} mi of ${zip}…` : "Loading prices…"}
              </div>
            ) : rowsError ? (
              <div className="p-12 text-center text-sm">
                <p className="text-destructive">Couldn't load prices.</p>
                <p className="mt-1 text-xs text-muted-foreground">{(rowsError as Error).message}</p>
              </div>
            ) : sortedRows.length === 0 ? (
              <div className="flex flex-col items-center gap-4 p-12 text-center text-sm text-muted-foreground">
                {useRadius ? (
                  <>
                    <p>
                      No verified pharmacies within{" "}
                      <span className="font-mono text-foreground">{radiusMiles} mi</span> of{" "}
                      <span className="font-mono text-foreground">{zip}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setZipDraft("");
                        navigate({
                          search: (prev: Record<string, unknown>) => ({ ...prev, zip: undefined }),
                          replace: true,
                        });
                      }}
                      className="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-90"
                    >
                      Show all verified pharmacies
                    </button>
                  </>
                ) : (
                  "No trustworthy prices available yet."
                )}
              </div>


            ) : (
              <div className="divide-y divide-border/60">
                {sortedRows.map((r, i) => {
                  const isBest = i === 0 && sort === "price";
                  return (
                    <motion.div
                      key={r.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: Math.min(i * 0.015, 0.3) }}
                      className="grid grid-cols-12 items-center gap-3 px-5 py-4 transition-colors hover:bg-secondary/40"
                    >
                      <div className="col-span-5">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                          {r.pharmacies?.name}
                          {isBest && (
                            <span className="inline-flex items-center rounded-full bg-success/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-success">
                              Best price
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {r.pharmacies?.city}, {r.pharmacies?.state} {r.pharmacies?.zip}
                          {typeof r.distance_miles === "number" && (
                            <span className="ml-1 font-mono text-[10px] text-accent">
                              · {r.distance_miles.toFixed(1)} mi
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="col-span-4">
                        <TrustBadge score={r.trust_score as number | null} />
                      </div>
                      <div className="col-span-3 text-right">
                        <div className={`font-mono text-base font-medium tabular-nums ${isBest ? "text-success" : "text-foreground"}`}>
                          {formatPrice(Number(r.price_cash))}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          ins. {formatPrice(Number(r.price_insurance))}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>

          {/* AI explain panel */}
          <aside className="rounded-2xl border border-border bg-foreground p-6 text-background lg:sticky lg:top-24 lg:self-start">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-background/60">
              <Sparkles className="h-3.5 w-3.5" />
              Pricing insight
            </div>
            <h3
              className="mt-3 text-2xl font-medium leading-tight tracking-tight"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Why is there a <em className="italic text-accent">spread</em>?
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-background/80">
              Compare the lowest and highest cash prices for{" "}
              {drug?.generic_name ?? "this drug"} — our analyst will explain the
              gap in plain English with cited industry patterns.
            </p>

            {explainOpen ? (
              <ExplainResult drugId={drug_id} rows={sortedRows} />
            ) : (
              <button
                type="button"
                onClick={() => setExplainOpen(true)}
                disabled={sortedRows.length < 2}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-background px-4 text-sm font-medium text-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                Explain this difference
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}

            <div className="mt-6 border-t border-background/15 pt-5 text-[11px] text-background/55">
              Every AI output is cited, cached, and logged. No PHI is ever sent to AI models.
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  mono,
}: {
  label: string;
  value: string;
  tone?: "success" | "warning";
  mono?: boolean;
}) {
  const toneClass =
    tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-foreground";
  return (
    <div>
      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div
        className={`mt-1 text-2xl font-light tracking-tight ${toneClass} ${

          mono ? "font-mono" : ""
        }`}
        style={mono ? undefined : { fontFamily: "var(--font-display)" }}
      >
        {value}
      </div>
    </div>
  );
}

function SortButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-7 items-center gap-1 rounded-full px-3 transition-colors ${
        active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      <ArrowUpDown className="h-3 w-3" />
      {children}
    </button>
  );
}

type PriceRow = {
  id: string;
  price_cash: number | null;
  pharmacies: { id: string; name: string | null } | null;
};

type ExplainPayload = {
  explanation: string;
  citations: { type: "data_point" | "industry_pattern"; text: string }[];
  confidence: "high" | "medium" | "low";
  cached: boolean;
  model_used: string;
  trace_id: string | null;
};

function ExplainResult({ drugId, rows }: { drugId: string; rows: PriceRow[] }) {
  // Cheapest vs most expensive — clearest spread story.
  const withPrice = rows.filter((r) => r.price_cash != null && r.pharmacies?.id);
  const sorted = [...withPrice].sort(
    (a, b) => Number(a.price_cash) - Number(b.price_cash),
  );
  const a = sorted[0];
  const b = sorted[sorted.length - 1];
  const aId = a?.pharmacies?.id;
  const bId = b?.pharmacies?.id;
  const canRun = !!(aId && bId && aId !== bId);

  const [rating, setRating] = useState<"helpful" | "unhelpful" | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["ai-explain-diff", drugId, aId, bId],
    enabled: canRun,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<ExplainPayload>(
        "explain-price-difference",
        { body: { drug_id: drugId, pharmacy_a_id: aId, pharmacy_b_id: bId } },
      );
      if (error) throw error;
      return data!;
    },
  });

  const rate = async (value: "helpful" | "unhelpful") => {
    if (!data?.trace_id) return;
    setRating(value);
    const { error } = await supabase.rpc("rate_ai_explanation" as never, {
      p_id: data.trace_id,
      p_rating: value,
    } as never);
    if (error) {
      toast.error("Couldn't save rating");
      setRating(null);
    } else {
      toast.success("Thanks for the feedback");
    }
  };

  if (!canRun) {
    return (
      <p className="mt-5 text-sm text-background/70">
        Need at least two priced pharmacies to compare.
      </p>
    );
  }

  if (isLoading) {
    return (
      <div className="mt-5 flex items-center gap-2 text-sm text-background/70">
        <Loader2 className="h-4 w-4 animate-spin" />
        Analyzing pricing patterns…
      </div>
    );
  }
  if (error || !data) {
    return (
      <p className="mt-5 text-sm text-background/70">
        Couldn't load explanation. Please try again later.
      </p>
    );
  }

  const confColor =
    data.confidence === "high" ? "bg-success" : data.confidence === "medium" ? "bg-amber-400" : "bg-background/40";

  return (
    <div className="mt-5 space-y-4 text-sm">
      <div className="font-mono text-[10px] uppercase tracking-wider text-[#10b981]">
        Pricing insight
      </div>
      <p
        className="text-[15px] leading-relaxed text-background/95"
        style={{ fontFamily: "var(--font-serif, ui-serif, Georgia, serif)" }}
      >
        {data.explanation}
      </p>

      <ol className="space-y-1.5 text-[12px] text-background/70">
        {data.citations.map((c, i) => (
          <li key={i} className="flex gap-2">
            <span className="font-mono text-background/50">{i + 1}.</span>
            <span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-background/40 mr-1.5">
                {c.type === "data_point" ? "data" : "pattern"}
              </span>
              {c.text}
            </span>
          </li>
        ))}
      </ol>

      <div className="flex items-center justify-between border-t border-background/15 pt-3 text-[11px] text-background/55">
        <span className="inline-flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${confColor}`} />
          {data.confidence} confidence
          {data.cached && <span className="ml-2 font-mono">· cached</span>}
          {data.model_used !== "google/gemini-2.5-flash" && (
            <span className="ml-2 font-mono">· {data.model_used}</span>
          )}
        </span>
        <span className="inline-flex items-center gap-2">
          <span>Was this helpful?</span>
          <button
            type="button"
            onClick={() => rate("helpful")}
            disabled={rating !== null}
            className={`rounded-full px-2 py-0.5 transition-colors ${rating === "helpful" ? "bg-success/30 text-background" : "hover:text-background"}`}
            aria-label="Helpful"
          >
            👍
          </button>
          <button
            type="button"
            onClick={() => rate("unhelpful")}
            disabled={rating !== null}
            className={`rounded-full px-2 py-0.5 transition-colors ${rating === "unhelpful" ? "bg-destructive/30 text-background" : "hover:text-background"}`}
            aria-label="Not helpful"
          >
            👎
          </button>
        </span>
      </div>
    </div>
  );
}
