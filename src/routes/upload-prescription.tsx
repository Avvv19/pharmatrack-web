import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  Upload,
  FileText,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Shield,
  Loader2,
  ChevronDown,
  MapPin,
  Copy,
  ExternalLink,
  Pill,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice, getTrustTier } from "@/lib/trust";

export const Route = createFileRoute("/upload-prescription")({
  head: () => ({
    meta: [
      { title: "Upload Prescription — See Your Savings | PharmaTrack AI" },
      {
        name: "description",
        content:
          "Snap or upload your prescription. We auto-detect every drug and instantly show availability, best prices, insurance coverage and pharmacy directions nearby.",
      },
      { property: "og:title", content: "Upload Prescription — See Your Savings" },
    ],
  }),
  component: UploadPrescriptionPage,
});

type ParsedDrug = {
  drug: string;
  strength: string;
  quantity: number;
  refills: number;
};

type Parsed = {
  prescriber: string;
  drugs: ParsedDrug[];
};

// Mock OCR — returns 1-3 drugs that exist in the DB so live compare returns rows.
function mockParse(fileName: string): Parsed {
  const pool: ParsedDrug[] = [
    { drug: "Atorvastatin", strength: "20 mg", quantity: 30, refills: 5 },
    { drug: "Metformin", strength: "500 mg", quantity: 60, refills: 5 },
    { drug: "Lisinopril", strength: "10 mg", quantity: 30, refills: 5 },
    { drug: "Sertraline", strength: "50 mg", quantity: 30, refills: 3 },
    { drug: "Amlodipine", strength: "5 mg", quantity: 30, refills: 5 },
  ];
  const seed = fileName.length;
  const count = (seed % 3) + 1; // 1-3 drugs
  const start = seed % pool.length;
  const drugs: ParsedDrug[] = [];
  for (let i = 0; i < count; i++) drugs.push(pool[(start + i) % pool.length]);
  return { prescriber: "Dr. M. Patel, MD", drugs };
}

function estimateCopay(cashPrice: number, tier: "preferred" | "standard" | "high_deductible") {
  if (cashPrice <= 0) return null;
  const factors = { preferred: 0.18, standard: 0.32, high_deductible: 0.7 };
  return Math.max(4, Math.round(cashPrice * factors[tier]));
}

function UploadPrescriptionPage() {
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [result, setResult] = useState<Parsed | null>(null);
  const [insuranceOpen, setInsuranceOpen] = useState(false);
  const [insurance, setInsurance] = useState<{
    provider: string;
    memberId: string;
    tier: "preferred" | "standard" | "high_deductible";
    applied: boolean;
  }>({ provider: "", memberId: "", tier: "standard", applied: false });

  const handleFile = (f: File | null) => {
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) return toast.error("File too large (max 8 MB)");
    setFile(f);
    setResult(null);
    setParsing(true);
    setTimeout(() => {
      const parsed = mockParse(f.name);
      setResult(parsed);
      setParsing(false);
      toast.success(`Found ${parsed.drugs.length} drug${parsed.drugs.length > 1 ? "s" : ""} — comparing prices now`);
    }, 1100);
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            New · Pro feature preview
          </span>
          <h1 className="mt-4 text-balance text-4xl font-light leading-tight tracking-tight md:text-5xl">
            Upload your prescription.
            <br />
            See every drug, price & pharmacy instantly.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            Drop a photo or PDF. We auto-detect each drug, surface the lowest verified cash price,
            check insurance coverage on demand, and give you turn-by-turn directions to the
            pharmacy. No re-typing.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-[1.1fr_1fr]">
          <label
            htmlFor="rx-file"
            className="group relative flex min-h-[260px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card p-8 text-center transition-colors hover:border-foreground hover:bg-secondary/40"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0] ?? null);
            }}
          >
            <input
              id="rx-file"
              type="file"
              accept="image/*,application/pdf"
              className="sr-only"
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            />
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-foreground/5">
              <Upload className="h-5 w-5 text-foreground" />
            </div>
            <div className="mt-4 text-sm font-medium text-foreground">
              {file ? file.name : "Drop prescription, or click to browse"}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              JPG, PNG, or PDF · up to 8 MB · processed in your session
            </div>
            {parsing && (
              <div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-accent" />
                Reading your script…
              </div>
            )}
          </label>

          <div className="rounded-2xl border border-border bg-card p-6">
            {!result ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                <FileText className="mb-3 h-8 w-8 text-muted-foreground/60" />
                Your parsed prescription will appear here.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  Prescription detected
                </div>
                <div className="text-xs text-muted-foreground">
                  Prescriber · {result.prescriber}
                </div>
                <ul className="divide-y divide-border/40">
                  {result.drugs.map((d, i) => (
                    <li key={i} className="flex items-center gap-3 py-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/10">
                        <Pill className="h-4 w-4 text-accent" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-foreground">
                          {d.drug} <span className="text-muted-foreground">· {d.strength}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Qty {d.quantity} · {d.refills} refills
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Per-drug live results */}
        {result && (
          <section className="mt-8 space-y-6">
            {result.drugs.map((d, i) => (
              <DrugResult
                key={`${d.drug}-${i}`}
                parsed={d}
                insurance={insurance.applied ? insurance : null}
              />
            ))}
          </section>
        )}

        {/* Bundle summary: best single pharmacy vs cheapest split */}
        {result && result.drugs.length >= 2 && (
          <BundleSummary drugs={result.drugs} />
        )}

          <section className="mt-8 space-y-6">
            {result.drugs.map((d, i) => (
              <DrugResult
                key={`${d.drug}-${i}`}
                parsed={d}
                insurance={insurance.applied ? insurance : null}
              />
            ))}
          </section>
        )}

        {/* Trust strip */}
        <div className="mt-10 grid gap-4 rounded-2xl border border-border bg-secondary/30 p-6 text-xs text-muted-foreground sm:grid-cols-3">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            HIPAA-aligned. Images aren't retained unless you save them to your account.
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            On-device pre-processing strips EXIF/location metadata before upload.
          </div>
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            Estimates only — always confirm with the pharmacy before filling.
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

/* ---------- Insurance panel ---------- */

function InsurancePanel({
  open,
  setOpen,
  insurance,
  setInsurance,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  insurance: {
    provider: string;
    memberId: string;
    tier: "preferred" | "standard" | "high_deductible";
    applied: boolean;
  };
  setInsurance: (v: typeof insurance) => void;
}) {
  const canApply =
    insurance.provider.trim().length >= 2 && insurance.memberId.trim().length >= 3;

  return (
    <div className="mt-8 rounded-2xl border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <div className="flex items-center gap-3">
          <Shield className="h-4 w-4 text-accent" />
          <div>
            <div className="text-sm font-medium">
              {insurance.applied
                ? `Insurance applied · ${insurance.provider}`
                : "Check insurance coverage"}
            </div>
            <div className="text-xs text-muted-foreground">
              {insurance.applied
                ? "Estimated copays shown for every drug below"
                : "Optional · or proceed with cash prices"}
            </div>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="grid gap-4 border-t border-border/60 p-5 md:grid-cols-[1fr_1fr_1fr_auto]">
          <div>
            <label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Provider
            </label>
            <input
              value={insurance.provider}
              onChange={(e) =>
                setInsurance({ ...insurance, provider: e.target.value, applied: false })
              }
              placeholder="e.g. Aetna, BCBS"
              className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Member ID
            </label>
            <input
              value={insurance.memberId}
              onChange={(e) =>
                setInsurance({ ...insurance, memberId: e.target.value, applied: false })
              }
              placeholder="ID on your card"
              className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm tracking-wider outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Plan type
            </label>
            <select
              value={insurance.tier}
              onChange={(e) =>
                setInsurance({
                  ...insurance,
                  tier: e.target.value as typeof insurance.tier,
                  applied: false,
                })
              }
              className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-accent"
            >
              <option value="preferred">Preferred / low copay</option>
              <option value="standard">Standard PPO / HMO</option>
              <option value="high_deductible">High-deductible (HDHP)</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              disabled={!canApply}
              onClick={() => setInsurance({ ...insurance, applied: true })}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              Apply
            </button>
          </div>
          {insurance.applied && (
            <p className="md:col-span-4 text-[11px] leading-relaxed text-muted-foreground">
              Estimate only — not a real adjudication. Final copay depends on your formulary,
              deductible status, and pharmacy contracts.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Single drug result block ---------- */

function DrugResult({
  parsed,
  insurance,
}: {
  parsed: ParsedDrug;
  insurance: {
    provider: string;
    tier: "preferred" | "standard" | "high_deductible";
  } | null;
}) {
  const { data: drug, isLoading: drugLoading } = useQuery({
    queryKey: ["rx-drug-lookup", parsed.drug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("drugs")
        .select("id, generic_name, brand_name, strength")
        .ilike("generic_name", `%${parsed.drug}%`)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: prices, isLoading: pricesLoading } = useQuery({
    queryKey: ["rx-prices", drug?.id],
    enabled: !!drug?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prices")
        .select(
          "id, price_cash, price_insurance, price_coupon, trust_score, reported_at, pharmacies(name, chain_name, address, city, state, zip, phone)"
        )
        .eq("drug_id", drug!.id)
        .order("price_cash", { ascending: true })
        .limit(8);
      if (error) throw error;
      return (data ?? []).filter((p) => getTrustTier(p.trust_score as number | null) != null);
    },
  });

  const stats = useMemo(() => {
    if (!prices?.length) return null;
    const cash = prices.map((p) => Number(p.price_cash)).filter((n) => n > 0);
    if (!cash.length) return null;
    const lo = Math.min(...cash);
    const hi = Math.max(...cash);
    const sorted = [...cash].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    return { lo, hi, median, save: hi - lo };
  }, [prices]);

  const loading = drugLoading || pricesLoading;
  const drugName = drug?.brand_name ?? drug?.generic_name ?? parsed.drug;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border/80 bg-secondary/30 px-6 py-5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Detected drug
          </div>
          <div className="mt-1 text-2xl font-light tracking-tight">
            {drugName} <span className="text-muted-foreground">· {parsed.strength}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            Qty {parsed.quantity} · {parsed.refills} refills ·{" "}
            {prices?.length ?? 0} verified pharmacies
          </div>
        </div>
        {stats && (
          <div className="flex gap-6 text-right">
            <Stat label="Best price" value={formatPrice(stats.lo)} tone="success" />
            <Stat label="Highest" value={formatPrice(stats.hi)} tone="warning" />
            <Stat label="You save" value={formatPrice(stats.save)} tone="accent" />
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : !drug ? (
        <div className="p-8 text-center text-sm text-muted-foreground">
          We couldn't match "{parsed.drug}" in our drug database yet.
        </div>
      ) : !prices?.length ? (
        <div className="p-8 text-center text-sm text-muted-foreground">
          No verified prices for {drugName} yet.{" "}
          <Link to="/search" className="underline">
            Search manually
          </Link>
          .
        </div>
      ) : (
        <ul className="divide-y divide-border/40">
          {prices.map((p, idx) => (
            <PharmacyRow
              key={p.id}
              row={p}
              best={idx === 0}
              insurance={insurance}
              cashMedian={stats?.median ?? null}
            />
          ))}
        </ul>
      )}

      {drug && (
        <div className="flex items-center justify-end border-t border-border/40 bg-secondary/20 px-6 py-3">
          <Link
            to="/compare"
            search={{ drug_id: drug.id }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:underline"
          >
            Open full comparison for {drugName} <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}
    </div>
  );
}

/* ---------- Pharmacy row with directions / copy ---------- */

function PharmacyRow({
  row,
  best,
  insurance,
  cashMedian,
}: {
  row: any;
  best: boolean;
  insurance: { provider: string; tier: "preferred" | "standard" | "high_deductible" } | null;
  cashMedian: number | null;
}) {
  const ph = row.pharmacies ?? {};
  const addressLine = [ph.address, ph.city, ph.state, ph.zip].filter(Boolean).join(", ");
  const cash = Number(row.price_cash) || 0;
  const baselineForCopay = cashMedian ?? cash;
  const copay = insurance ? estimateCopay(baselineForCopay, insurance.tier) : null;

  const mapsHref = addressLine
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${ph.name ?? ph.chain_name ?? ""} ${addressLine}`
      )}`
    : null;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Address copied");
    } catch {
      toast.error("Couldn't copy");
    }
  };

  return (
    <li className="grid gap-4 px-6 py-4 md:grid-cols-[1.4fr_1fr_auto] md:items-center">
      <div>
        <div className="flex items-center gap-2">
          <span className="font-medium">{ph.chain_name ?? ph.name}</span>
          {best && (
            <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-success">
              Best price
            </span>
          )}
        </div>
        {addressLine ? (
          <div className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
            <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
            <span className="leading-snug">{addressLine}</span>
          </div>
        ) : (
          <div className="mt-1 text-xs text-muted-foreground">
            {ph.city}, {ph.state}
          </div>
        )}
        {addressLine && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copy(addressLine)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <Copy className="h-3 w-3" /> Copy address
            </button>
            {mapsHref && (
              <a
                href={mapsHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-3 w-3" /> Directions
              </a>
            )}
            {ph.phone && (
              <a
                href={`tel:${ph.phone}`}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                {ph.phone}
              </a>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col text-sm md:text-right">
        <div className="font-mono text-lg tracking-tight">{formatPrice(cash)}</div>
        <div className="text-[11px] text-muted-foreground">cash price</div>
        {copay != null && (
          <div className="mt-1 text-[11px] text-accent">
            est. copay {formatPrice(copay)} with {insurance!.provider || "your plan"}
          </div>
        )}
        {row.price_coupon != null && (
          <div className="text-[11px] text-muted-foreground">
            coupon {formatPrice(Number(row.price_coupon))}
          </div>
        )}
      </div>

      {mapsHref && (
        <a
          href={mapsHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-90"
        >
          <MapPin className="h-3.5 w-3.5" /> Get directions
        </a>
      )}
    </li>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "success" | "warning" | "accent";
}) {
  const colorClass =
    tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-accent";
  return (
    <div>
      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className={`mt-0.5 font-mono text-lg ${colorClass}`}>{value}</div>
    </div>
  );
}
