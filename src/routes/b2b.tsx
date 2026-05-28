import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Building2, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/b2b")({
  head: () => ({
    meta: [
      { title: "PharmaTrack for Business — Pharmacy & Provider API" },
      { name: "description", content: "Bulk drug pricing data, formulary management, and API access for pharmacies, payers, and health systems." },
    ],
  }),
  component: B2BPage,
});

function B2BPage() {
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ full_name: "", work_email: "", organization: "", org_type: "pharmacy", message: "" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await supabase.from("contact_sales").insert(form);
    setSubmitting(false);
    if (error) { toast.error("Submission failed. Try again."); return; }
    setSent(true);
    toast.success("Thanks — our team will reach out within 1 business day.");
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-5xl px-6 py-20 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">For Business</p>
          <h1 className="mt-4 text-4xl font-light leading-tight tracking-tight md:text-6xl" style={{ fontFamily: "var(--font-display)" }}>
            Drug pricing intelligence at scale.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground">
            Real-time NDC pricing across 24,711+ FDA-registered drugs and 200+ pharmacy chains.
            Built for payers, PBMs, health systems, and pharmacy networks.
          </p>
        </section>

        <section className="mx-auto grid max-w-5xl gap-6 px-6 pb-20 md:grid-cols-3">
          {[
            { t: "Bulk API access", d: "REST endpoints for price lookup, formulary checks, and alternatives." },
            { t: "Custom formularies", d: "Upload your covered drug list; we surface savings opportunities per member." },
            { t: "Audit-grade data", d: "Every price observation is hash-chained, source-attributed, and HIPAA-aligned." },
          ].map((f) => (
            <div key={f.t} className="rounded-2xl border border-border/60 p-6">
              <Building2 className="h-5 w-5 text-primary" />
              <h3 className="mt-4 text-base font-medium">{f.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </section>

        <section className="mx-auto max-w-2xl px-6 pb-24">
          <div className="rounded-3xl border border-border/60 bg-card/30 p-8">
            <h2 className="text-2xl font-light tracking-tight" style={{ fontFamily: "var(--font-display)" }}>Contact sales</h2>
            {sent ? (
              <div className="mt-8 flex flex-col items-center gap-3 py-8 text-center">
                <CheckCircle2 className="h-12 w-12 text-primary" />
                <p className="text-sm">We received your request and will respond within 1 business day.</p>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-6 space-y-4">
                <Input required placeholder="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                <Input required type="email" placeholder="Work email" value={form.work_email} onChange={(e) => setForm({ ...form, work_email: e.target.value })} />
                <Input required placeholder="Organization" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.org_type} onChange={(e) => setForm({ ...form, org_type: e.target.value })}>
                  <option value="pharmacy">Pharmacy / Chain</option>
                  <option value="payer">Payer / PBM</option>
                  <option value="health_system">Health system</option>
                  <option value="employer">Employer</option>
                  <option value="other">Other</option>
                </select>
                <Textarea placeholder="What are you trying to solve?" rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Request a call
                </Button>
              </form>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
