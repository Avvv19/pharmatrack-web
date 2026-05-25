import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ShieldCheck, Search, AlertCircle, CheckCircle2, Info } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/formulary")({
  head: () => ({
    meta: [
      { title: "Insurance Formulary Check — PharmaTrack AI" },
      {
        name: "description",
        content:
          "Check whether your drug is covered by Aetna, UnitedHealthcare, Cigna, BCBS, Humana, Kaiser, Express Scripts, CVS Caremark, OptumRx, Anthem, Medicare Part D, Medicaid and more.",
      },
      { property: "og:title", content: "Insurance Formulary Check" },
    ],
  }),
  component: FormularyPage,
});

// Major US payers / PBMs
const PAYERS = [
  { id: "aetna", name: "Aetna", type: "Commercial" },
  { id: "uhc", name: "UnitedHealthcare", type: "Commercial" },
  { id: "cigna", name: "Cigna", type: "Commercial" },
  { id: "bcbs", name: "Blue Cross Blue Shield", type: "Commercial" },
  { id: "humana", name: "Humana", type: "Commercial / Medicare" },
  { id: "kaiser", name: "Kaiser Permanente", type: "Integrated HMO" },
  { id: "anthem", name: "Anthem", type: "Commercial" },
  { id: "molina", name: "Molina Healthcare", type: "Medicaid / Marketplace" },
  { id: "centene", name: "Centene / Ambetter", type: "Marketplace" },
  { id: "express-scripts", name: "Express Scripts", type: "PBM" },
  { id: "caremark", name: "CVS Caremark", type: "PBM" },
  { id: "optumrx", name: "OptumRx", type: "PBM" },
  { id: "medicare-d", name: "Medicare Part D", type: "Federal" },
  { id: "medicaid", name: "Medicaid (state)", type: "State / Federal" },
  { id: "tricare", name: "TRICARE", type: "Military" },
  { id: "va", name: "VA Health", type: "Veterans" },
] as const;

// Minimal demo formulary — real product calls payer formulary APIs / Mediplus.
// Drugs not in this map will trigger the "sorry, no data" fallback.
type Tier = { tier: 1 | 2 | 3 | 4 | 5; copay: number; pa: boolean; step: boolean; notes?: string };
const FORMULARY: Record<string, Partial<Record<string, Tier>>> = {
  atorvastatin: {
    aetna: { tier: 1, copay: 4, pa: false, step: false },
    uhc: { tier: 1, copay: 5, pa: false, step: false },
    cigna: { tier: 1, copay: 4, pa: false, step: false },
    bcbs: { tier: 1, copay: 5, pa: false, step: false },
    humana: { tier: 1, copay: 0, pa: false, step: false, notes: "Preferred generic" },
    kaiser: { tier: 1, copay: 5, pa: false, step: false },
    "express-scripts": { tier: 1, copay: 4, pa: false, step: false },
    caremark: { tier: 1, copay: 4, pa: false, step: false },
    optumrx: { tier: 1, copay: 5, pa: false, step: false },
    "medicare-d": { tier: 1, copay: 1, pa: false, step: false },
  },
  metformin: {
    aetna: { tier: 1, copay: 0, pa: false, step: false },
    uhc: { tier: 1, copay: 0, pa: false, step: false },
    cigna: { tier: 1, copay: 0, pa: false, step: false },
    bcbs: { tier: 1, copay: 0, pa: false, step: false },
    humana: { tier: 1, copay: 0, pa: false, step: false },
    kaiser: { tier: 1, copay: 5, pa: false, step: false },
    "express-scripts": { tier: 1, copay: 0, pa: false, step: false },
    caremark: { tier: 1, copay: 0, pa: false, step: false },
    optumrx: { tier: 1, copay: 0, pa: false, step: false },
    "medicare-d": { tier: 1, copay: 0, pa: false, step: false },
    medicaid: { tier: 1, copay: 1, pa: false, step: false },
  },
  ozempic: {
    aetna: { tier: 3, copay: 45, pa: true, step: true, notes: "Step therapy: metformin first" },
    uhc: { tier: 3, copay: 50, pa: true, step: true },
    cigna: { tier: 3, copay: 40, pa: true, step: true },
    bcbs: { tier: 3, copay: 45, pa: true, step: true },
    humana: { tier: 3, copay: 47, pa: true, step: false },
    "express-scripts": { tier: 3, copay: 45, pa: true, step: true },
    caremark: { tier: 3, copay: 50, pa: true, step: true },
    optumrx: { tier: 3, copay: 45, pa: true, step: true },
    "medicare-d": { tier: 3, copay: 47, pa: true, step: false, notes: "Diabetes indication only" },
  },
  lisinopril: {
    aetna: { tier: 1, copay: 0, pa: false, step: false },
    uhc: { tier: 1, copay: 0, pa: false, step: false },
    cigna: { tier: 1, copay: 0, pa: false, step: false },
    bcbs: { tier: 1, copay: 0, pa: false, step: false },
    humana: { tier: 1, copay: 0, pa: false, step: false },
    kaiser: { tier: 1, copay: 5, pa: false, step: false },
    caremark: { tier: 1, copay: 0, pa: false, step: false },
    "medicare-d": { tier: 1, copay: 0, pa: false, step: false },
  },
  sertraline: {
    aetna: { tier: 1, copay: 4, pa: false, step: false },
    uhc: { tier: 1, copay: 5, pa: false, step: false },
    cigna: { tier: 1, copay: 4, pa: false, step: false },
    bcbs: { tier: 1, copay: 5, pa: false, step: false },
    caremark: { tier: 1, copay: 4, pa: false, step: false },
    "express-scripts": { tier: 1, copay: 4, pa: false, step: false },
  },
  humira: {
    aetna: { tier: 5, copay: 250, pa: true, step: true, notes: "Specialty pharmacy required" },
    uhc: { tier: 5, copay: 300, pa: true, step: true },
    cigna: { tier: 5, copay: 250, pa: true, step: true },
    bcbs: { tier: 5, copay: 275, pa: true, step: true },
    caremark: { tier: 5, copay: 250, pa: true, step: true },
    "express-scripts": { tier: 5, copay: 250, pa: true, step: true },
  },
};

const KNOWN_DRUGS = Object.keys(FORMULARY);

type Result =
  | { kind: "ok"; drug: string; rows: Array<{ payer: (typeof PAYERS)[number]; tier: Tier | null }> }
  | { kind: "unknown"; drug: string };

function FormularyPage() {
  const [drug, setDrug] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const check = () => {
    const key = drug.trim().toLowerCase();
    if (!key) return;
    const data = FORMULARY[key];
    if (!data) {
      setResult({ kind: "unknown", drug: drug.trim() });
      return;
    }
    setResult({
      kind: "ok",
      drug: drug.trim(),
      rows: PAYERS.map((p) => ({ payer: p, tier: data[p.id] ?? null })),
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
            Insurance · Formulary check
          </span>
          <h1 className="mt-4 text-balance text-4xl font-light leading-tight tracking-tight md:text-5xl">
            Is your drug covered?
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            Look up tier, copay, prior authorization and step-therapy requirements across the
            major U.S. payers and PBMs in one view.
          </p>
        </div>

        {/* Input */}
        <div className="mt-10 flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={drug}
              onChange={(e) => setDrug(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && check()}
              placeholder="Enter a drug name (e.g. Atorvastatin, Ozempic, Humira)"
              className="h-11 w-full rounded-full border border-border bg-background pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-foreground/15"
            />
          </div>
          <button
            onClick={check}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
          >
            <ShieldCheck className="h-4 w-4" />
            Check coverage
          </button>
        </div>

        <div className="mt-2 flex flex-wrap gap-2 px-1 text-[11px] text-muted-foreground">
          Try:
          {KNOWN_DRUGS.map((d) => (
            <button
              key={d}
              onClick={() => {
                setDrug(d);
              }}
              className="rounded-full border border-border px-2 py-0.5 capitalize hover:bg-secondary"
            >
              {d}
            </button>
          ))}
        </div>

        {/* Results */}
        {result?.kind === "unknown" && (
          <div className="mt-10 flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/5 p-6">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="text-sm">
              <div className="font-medium text-foreground">
                Sorry — we don't have formulary data for "{result.drug}" yet.
              </div>
              <p className="mt-1 text-muted-foreground">
                Our payer coverage dataset is being expanded. We currently cover {KNOWN_DRUGS.length}{" "}
                high-volume drugs across {PAYERS.length} payers. Save this drug and we'll notify
                you the moment formulary data becomes available.
              </p>
            </div>
          </div>
        )}

        {result?.kind === "ok" && (
          <div className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-light tracking-tight">
                Coverage for <span className="capitalize">{result.drug}</span>
              </h2>
              <span className="text-xs text-muted-foreground">
                {result.rows.filter((r) => r.tier).length} of {PAYERS.length} payers cover this drug
              </span>
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Payer / PBM</th>
                    <th className="px-5 py-3 font-medium">Type</th>
                    <th className="px-5 py-3 font-medium">Tier</th>
                    <th className="px-5 py-3 font-medium">Est. copay</th>
                    <th className="px-5 py-3 font-medium">Prior auth</th>
                    <th className="px-5 py-3 font-medium">Step therapy</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map(({ payer, tier }) => (
                    <tr key={payer.id} className="border-t border-border">
                      <td className="px-5 py-3 font-medium">{payer.name}</td>
                      <td className="px-5 py-3 text-xs text-muted-foreground">{payer.type}</td>
                      {tier ? (
                        <>
                          <td className="px-5 py-3">
                            <span
                              className={`inline-flex h-6 items-center rounded-full px-2 text-xs font-medium ${
                                tier.tier <= 2
                                  ? "bg-success/15 text-success"
                                  : tier.tier === 3
                                    ? "bg-warning/15 text-warning"
                                    : "bg-danger/15 text-danger"
                              }`}
                            >
                              Tier {tier.tier}
                            </span>
                          </td>
                          <td className="px-5 py-3">${tier.copay}</td>
                          <td className="px-5 py-3 text-xs">
                            {tier.pa ? (
                              <span className="text-warning">Required</span>
                            ) : (
                              <span className="text-muted-foreground">No</span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-xs">
                            {tier.step ? (
                              <span className="text-warning">Yes</span>
                            ) : (
                              <span className="text-muted-foreground">No</span>
                            )}
                          </td>
                        </>
                      ) : (
                        <td colSpan={4} className="px-5 py-3 text-xs italic text-muted-foreground">
                          Sorry — no data available for this payer
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Copays shown are typical for a 30-day supply on standard plans. Your actual cost
              depends on plan tier, deductible status and pharmacy network.
            </div>
          </div>
        )}

        {/* Payer grid (when no search yet) */}
        {!result && (
          <div className="mt-12">
            <div className="mb-4 text-xs uppercase tracking-wider text-muted-foreground">
              Payers & PBMs we check
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {PAYERS.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/40"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success" />
                    <div className="text-sm font-medium">{p.name}</div>
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">{p.type}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
