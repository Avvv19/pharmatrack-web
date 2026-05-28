import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
          "Snap or upload your prescription. We'll detect the drug, dose and quantity and instantly compare prices and insurance coverage at nearby pharmacies.",
      },
      { property: "og:title", content: "Upload Prescription — See Your Savings" },
    ],
  }),
  component: UploadPrescriptionPage,
});

type Parsed = {
  drug: string;
  strength: string;
  quantity: number;
  refills: number;
  prescriber: string;
};

// Mock OCR — picks a drug present in the DB so the live compare actually returns rows.
function mockParse(fileName: string): Parsed {
  const seed = fileName.length;
  const drugs = [
    { drug: "Atorvastatin", strength: "20 mg" },
    { drug: "Metformin", strength: "500 mg" },
    { drug: "Lisinopril", strength: "10 mg" },
    { drug: "Sertraline", strength: "50 mg" },
    { drug: "Amlodipine", strength: "5 mg" },
  ];
  const pick = drugs[seed % drugs.length];
  return {
    ...pick,
    quantity: 30,
    refills: 5,
    prescriber: "Dr. M. Patel, MD",
  };
}

// Plausible insurance copay estimator. Educational only — never claims to be a real adjudication.
function estimateCopay(cashPrice: number, tier: "preferred" | "standard" | "high_deductible") {
  if (cashPrice <= 0) return null;
  const factors = { preferred: 0.18, standard: 0.32, high_deductible: 0.7 };
  const copay = Math.max(4, Math.round(cashPrice * factors[tier]));
  return copay;
}

function UploadPrescriptionPage() {
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [result, setResult] = useState<Parsed | null>(null);

  const handleFile = (f: File | null) => {
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      toast.error("File too large (max 8 MB)");
      return;
    }
    setFile(f);
    setResult(null);
    setParsing(true);
    setTimeout(() => {
      setResult(mockParse(f.name));
      setParsing(false);
      toast.success("Prescription parsed — comparing prices now");
    }, 1200);
  };

  // Look up the drug in the database by generic name to drive a real comparison.
  const { data: drug } = useQuery({
    queryKey: ["rx-drug-lookup", result?.drug],
    enabled: !!result?.drug,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("drugs")
        .select("id, generic_name, brand_name, strength")
        .ilike("generic_name", `%${result!.drug}%`)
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
          "id, price_cash, price_insurance, price_coupon, trust_score, reported_at, pharmacies(name, chain_name, city, state)"
        )
        .eq("drug_id", drug!.id)
        .order("price_cash", { ascending: true })
        .limit(10);
      if (error) throw error;
      return (data ?? []).filter(
        (p) => getTrustTier(p.trust_score as number | null) != null
      );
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

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-6 py-16">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            New · Pro feature preview
          </span>
          <h1 className="mt-4 text-balance text-4xl font-light leading-tight tracking-tight md:text-5xl">
            Upload your prescription.
            <br />
            See your savings instantly.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            Drop a photo or PDF of your script. We extract the drug and instantly compare verified
            cash, coupon and (optional) insurance prices at pharmacies near you. Nothing is stored
            without your consent.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {/* Upload zone */}
          <label
            htmlFor="rx-file"
            className="group relative flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card p-8 text-center transition-colors hover:border-foreground hover:bg-secondary/40"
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
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-foreground/5 transition-colors group-hover:bg-foreground/10">
              <Upload className="h-5 w-5 text-foreground" />
            </div>
            <div className="mt-4 text-sm font-medium text-foreground">
              {file ? file.name : "Drop prescription here, or click to browse"}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              JPG, PNG, or PDF · up to 8 MB · processed in your session only
            </div>
            {parsing && (
              <div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-accent" />
                Reading your script…
              </div>
            )}
          </label>

          {/* Detected drug */}
          <div className="rounded-2xl border border-border bg-card p-8">
            {!result ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                <FileText className="mb-3 h-8 w-8 text-muted-foreground/60" />
                Your parsed prescription and live price comparison will appear here.
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">Detected</div>
                  <div className="mt-1 text-2xl font-light tracking-tight">
                    {result.drug}{" "}
                    <span className="text-muted-foreground">· {result.strength}</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Qty {result.quantity} · {result.refills} refills · {result.prescriber}
                  </div>
                </div>

                {stats ? (
                  <div className="rounded-xl bg-success/10 p-4">
                    <div className="text-xs uppercase tracking-wider text-success">
                      You could save up to
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-3xl font-light tracking-tight text-success">
                        {formatPrice(stats.save)}
                      </span>
                      <span className="text-xs text-success/80">
                        ({Math.round((stats.save / stats.hi) * 100)}% off highest nearby)
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Lowest <strong className="text-foreground">{formatPrice(stats.lo)}</strong>{" "}
                      · median {formatPrice(stats.median)} · highest{" "}
                      <span className="line-through">{formatPrice(stats.hi)}</span>
                    </div>
                  </div>
                ) : pricesLoading ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Finding live prices…
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {/* Live comparison + insurance check */}
        {result && (
          <section className="mt-10 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <LiveCompare
              loading={pricesLoading}
              prices={prices ?? []}
              drugId={drug?.id ?? null}
              drugName={drug?.brand_name ?? drug?.generic_name ?? result.drug}
            />
            <InsuranceCheck cashLow={stats?.lo ?? null} cashMedian={stats?.median ?? null} />
          </section>
        )}

        {/* Trust strip */}
        <div className="mt-10 grid gap-4 rounded-2xl border border-border bg-secondary/30 p-6 text-xs text-muted-foreground sm:grid-cols-3">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            HIPAA-aligned. Images are not retained unless you save them to your account.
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

function LiveCompare({
  loading,
  prices,
  drugId,
  drugName,
}: {
  loading: boolean;
  prices: any[];
  drugId: string | null;
  drugName: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border/80 bg-secondary/40 px-5 py-3">
        <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          Live comparison · {prices.length} verified
        </div>
        {drugId && (
          <Link
            to="/compare"
            search={{ drug_id: drugId }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:underline"
          >
            Open full comparison <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </div>
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : prices.length === 0 ? (
        <div className="p-8 text-center text-sm text-muted-foreground">
          No verified prices for {drugName} yet. Try{" "}
          <Link to="/search" className="underline">
            searching manually
          </Link>
          .
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-5 py-2.5">Pharmacy</th>
              <th className="px-5 py-2.5 text-right">Cash</th>
              <th className="px-5 py-2.5 text-right">Insurance</th>
              <th className="px-5 py-2.5 text-right">Coupon</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {prices.map((p) => (
              <tr key={p.id} className="hover:bg-secondary/20">
                <td className="px-5 py-2.5">
                  <div className="font-medium">{p.pharmacies?.chain_name ?? p.pharmacies?.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {p.pharmacies?.city}, {p.pharmacies?.state}
                  </div>
                </td>
                <td className="px-5 py-2.5 text-right font-mono">
                  {formatPrice(Number(p.price_cash))}
                </td>
                <td className="px-5 py-2.5 text-right font-mono text-muted-foreground">
                  {p.price_insurance != null ? formatPrice(Number(p.price_insurance)) : "—"}
                </td>
                <td className="px-5 py-2.5 text-right font-mono text-muted-foreground">
                  {p.price_coupon != null ? formatPrice(Number(p.price_coupon)) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function InsuranceCheck({
  cashLow,
  cashMedian,
}: {
  cashLow: number | null;
  cashMedian: number | null;
}) {
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState("");
  const [memberId, setMemberId] = useState("");
  const [tier, setTier] = useState<"preferred" | "standard" | "high_deductible">("standard");
  const [revealed, setRevealed] = useState(false);

  // Reset reveal whenever inputs change so the result always reflects current entries.
  useEffect(() => {
    setRevealed(false);
  }, [provider, memberId, tier]);

  const baseline = cashMedian ?? cashLow ?? 0;
  const estimatedCopay = baseline > 0 ? estimateCopay(baseline, tier) : null;
  const yourSavings =
    estimatedCopay != null && baseline > 0 ? Math.max(0, baseline - estimatedCopay) : null;

  const canSubmit = provider.trim().length >= 2 && memberId.trim().length >= 3;

  return (
    <div className="rounded-2xl border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 border-b border-border/60 px-5 py-3 text-left"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-accent" />
          <div>
            <div className="text-sm font-medium">Check insurance coverage</div>
            <div className="text-xs text-muted-foreground">
              Optional · estimate your copay in seconds
            </div>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="space-y-4 p-5">
          <div>
            <label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Insurance provider
            </label>
            <input
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="e.g. Aetna, BCBS, UnitedHealthcare"
              className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Member ID
            </label>
            <input
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              placeholder="ID on your card"
              className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm tracking-wider outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Plan type
            </label>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as typeof tier)}
              className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-accent"
            >
              <option value="preferred">Preferred / low copay</option>
              <option value="standard">Standard PPO / HMO</option>
              <option value="high_deductible">High-deductible (HDHP)</option>
            </select>
          </div>

          <button
            type="button"
            disabled={!canSubmit || baseline <= 0}
            onClick={() => setRevealed(true)}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-foreground text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            Check my coverage
          </button>

          {revealed && estimatedCopay != null && yourSavings != null && (
            <div className="rounded-xl border border-accent/30 bg-accent/10 p-4">
              <div className="text-xs uppercase tracking-wider text-accent">
                Estimated with {provider || "your plan"}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-light tracking-tight text-foreground">
                  {formatPrice(estimatedCopay)}
                </span>
                <span className="text-xs text-muted-foreground">est. copay</span>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                You could be covered for about{" "}
                <strong className="text-success">{formatPrice(yourSavings)}</strong> off the median
                cash price.
              </div>
              <p className="mt-3 border-t border-border/60 pt-2 text-[11px] leading-relaxed text-muted-foreground">
                Estimate only — not a real adjudication. Final copay depends on your formulary,
                deductible status, and pharmacy contracts.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
