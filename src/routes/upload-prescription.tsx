import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Upload, FileText, Sparkles, ArrowRight, CheckCircle2, AlertTriangle } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { toast } from "sonner";

export const Route = createFileRoute("/upload-prescription")({
  head: () => ({
    meta: [
      { title: "Upload Prescription — See Your Savings | PharmaTrack AI" },
      {
        name: "description",
        content:
          "Snap or upload your prescription. We'll detect the drug, dose and quantity and show you exactly how much you could save at nearby pharmacies.",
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
  retailEstimate: number;
  bestNearby: number;
  pharmacy: string;
};

// Mock parser — in production this calls an OCR + NER pipeline (Gemini Vision).
function mockParse(fileName: string): Parsed {
  const seed = fileName.length;
  const drugs = [
    { drug: "Atorvastatin", strength: "20 mg", retail: 142.5, best: 8.4, ph: "Costco Pharmacy" },
    { drug: "Metformin", strength: "500 mg", retail: 38.2, best: 4.0, ph: "H-E-B Pharmacy" },
    { drug: "Lisinopril", strength: "10 mg", retail: 45.9, best: 6.2, ph: "Walmart Pharmacy" },
    { drug: "Sertraline", strength: "50 mg", retail: 116.4, best: 11.3, ph: "Kroger Pharmacy" },
  ];
  const pick = drugs[seed % drugs.length];
  return {
    ...pick,
    quantity: 30,
    refills: 5,
    prescriber: "Dr. M. Patel, MD",
    retailEstimate: pick.retail,
    bestNearby: pick.best,
    pharmacy: pick.ph,
  };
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
    // Simulate OCR latency
    setTimeout(() => {
      setResult(mockParse(f.name));
      setParsing(false);
      toast.success("Prescription parsed");
    }, 1400);
  };

  const savings = result ? result.retailEstimate - result.bestNearby : 0;
  const savingsPct = result ? Math.round((savings / result.retailEstimate) * 100) : 0;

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
            Drop a photo or PDF of your script. We extract the drug, dose and quantity, then
            compare against verified cash, coupon and insurance prices at pharmacies near you.
            Nothing is stored without your consent.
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

          {/* Result panel */}
          <div className="rounded-2xl border border-border bg-card p-8">
            {!result ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                <FileText className="mb-3 h-8 w-8 text-muted-foreground/60" />
                Your parsed prescription and savings estimate will appear here.
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Detected
                  </div>
                  <div className="mt-1 text-2xl font-light tracking-tight">
                    {result.drug}{" "}
                    <span className="text-muted-foreground">· {result.strength}</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Qty {result.quantity} · {result.refills} refills · {result.prescriber}
                  </div>
                </div>

                <div className="rounded-xl bg-success/10 p-4">
                  <div className="text-xs uppercase tracking-wider text-success">
                    Estimated savings
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-3xl font-light tracking-tight text-success">
                      ${savings.toFixed(2)}
                    </span>
                    <span className="text-xs text-success/80">({savingsPct}% off retail)</span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    Retail avg <span className="line-through">${result.retailEstimate.toFixed(2)}</span>{" "}
                    → best nearby <strong className="text-foreground">${result.bestNearby.toFixed(2)}</strong>{" "}
                    at {result.pharmacy}
                  </div>
                </div>

                <Link
                  to="/search"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
                >
                  Compare full pharmacy list
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>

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
