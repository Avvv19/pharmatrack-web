import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Building2, Check, Loader2, Stethoscope, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/logo";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Welcome — PharmaTrack AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OnboardingPage,
});

type Role = "patient" | "pharmacy_admin" | "enterprise_admin";

const roles: { id: Role; icon: typeof Users; title: string; description: string }[] = [
  { id: "patient", icon: Users, title: "Patient", description: "I want to compare prices and save on my prescriptions." },
  { id: "pharmacy_admin", icon: Building2, title: "Pharmacy", description: "I manage pricing for a pharmacy or chain." },
  { id: "enterprise_admin", icon: Stethoscope, title: "Employer / Payer", description: "I audit PBM contracts or manage employee benefits." },
];

const consents = [
  { id: "data_collection", label: "Data collection", description: "Allow PharmaTrack to store your saved drugs and alert preferences.", required: true },
  { id: "ai_processing", label: "AI-powered explanations", description: "Use AI to explain pricing differences. No PHI is ever sent to AI models.", required: false },
  { id: "analytics", label: "Product analytics", description: "Help us improve by sharing anonymized usage analytics.", required: false },
  { id: "marketing", label: "Product updates", description: "Email me about new features and savings opportunities.", required: false },
] as const;

function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [role, setRole] = useState<Role>("patient");
  const [orgName, setOrgName] = useState("");
  const [consentState, setConsentState] = useState<Record<string, boolean>>({
    data_collection: true,
    ai_processing: true,
    analytics: true,
    marketing: false,
  });
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        navigate({ to: "/auth" });
        return;
      }
      setUser({ id: data.user.id, email: data.user.email ?? null });
    });
  }, [navigate]);

  const completeOnboarding = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Save org name if applicable
      if (role !== "patient" && orgName.trim()) {
        const { error: profErr } = await supabase
          .from("profiles")
          .update({ organization_name: orgName.trim(), onboarded: true })
          .eq("id", user.id);
        if (profErr) throw profErr;
      } else {
        const { error: profErr } = await supabase
          .from("profiles")
          .update({ onboarded: true })
          .eq("id", user.id);
        if (profErr) throw profErr;
      }

      // Add additional role if non-patient (default 'patient' already exists from trigger)
      if (role !== "patient") {
        await supabase.from("user_roles").insert({ user_id: user.id, role });
      }

      // Record consent grants
      const rows = consents
        .filter((c) => consentState[c.id])
        .map((c) => ({
          user_id: user.id,
          consent_type: c.id as "data_collection" | "ai_processing" | "analytics" | "marketing",
          granted: true,
          version: "1.0",
        }));
      if (rows.length) await supabase.from("consent_records").insert(rows);

      toast.success("You're all set");
      navigate({ to: "/dashboard" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <Logo />
          <span className="font-mono text-xs text-muted-foreground">step {step} / 2</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-16">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {step === 1 ? (
            <>
              <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
                Choose your path
              </span>
              <h1
                className="mt-3 text-4xl font-light tracking-tight md:text-5xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                How will you use PharmaTrack?
              </h1>
              <p className="mt-3 text-sm text-muted-foreground">
                We'll tailor the dashboard to your needs. You can change this later.
              </p>

              <div className="mt-10 space-y-3">
                {roles.map((r) => {
                  const active = role === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRole(r.id)}
                      className={`group flex w-full items-start gap-4 rounded-2xl border p-5 text-left transition-all ${
                        active
                          ? "border-foreground bg-card shadow-lg shadow-foreground/[0.05]"
                          : "border-border bg-card hover:border-accent/40"
                      }`}
                    >
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          active ? "bg-foreground text-background" : "bg-secondary text-foreground"
                        }`}
                      >
                        <r.icon className="h-5 w-5" />
                      </span>
                      <div className="flex-1">
                        <div className="text-base font-medium text-foreground">{r.title}</div>
                        <div className="mt-1 text-sm text-muted-foreground">{r.description}</div>
                      </div>
                      {active && (
                        <Check className="mt-1.5 h-5 w-5 shrink-0 text-foreground" />
                      )}
                    </button>
                  );
                })}
              </div>

              {role !== "patient" && (
                <div className="mt-6">
                  <label className="text-xs font-medium text-foreground">Organization name</label>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    className="mt-1 h-11 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-accent"
                    placeholder={role === "pharmacy_admin" ? "Acme Pharmacy" : "Acme Corp Benefits"}
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => setStep(2)}
                className="mt-10 inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
                Your privacy, your control
              </span>
              <h1
                className="mt-3 text-4xl font-light tracking-tight md:text-5xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                What can we do with your data?
              </h1>
              <p className="mt-3 text-sm text-muted-foreground">
                You can revoke any of these at any time. We never sell your data.
              </p>

              <div className="mt-10 space-y-2">
                {consents.map((c) => (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-start gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:bg-secondary/40"
                  >
                    <input
                      type="checkbox"
                      checked={consentState[c.id]}
                      disabled={c.required}
                      onChange={(e) =>
                        setConsentState((s) => ({ ...s, [c.id]: e.target.checked }))
                      }
                      className="mt-1 h-4 w-4 rounded border-border accent-foreground"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                        {c.label}
                        {c.required && (
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            required
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {c.description}
                      </div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="mt-10 flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex h-11 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={completeOnboarding}
                  disabled={loading || !consentState.data_collection}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Enter PharmaTrack
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}
