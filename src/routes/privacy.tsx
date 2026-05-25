import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, LegalSection } from "@/components/legal-page";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — PharmaTrack AI" },
      {
        name: "description",
        content:
          "How PharmaTrack AI collects, uses, and protects your data. HIPAA-aligned, minimal collection, never sold.",
      },
    ],
  }),
  component: () => (
    <LegalPage eyebrow="Legal" title="Privacy Policy" updated="May 1, 2026">
      <LegalSection title="Our commitment">
        <p>
          PharmaTrack AI is designed for one job: help you understand and reduce prescription
          costs. We collect the minimum data required to do that, we never sell your data, and we
          treat any health-related information as Protected Health Information (PHI) by default —
          even when not legally required to.
        </p>
      </LegalSection>
      <LegalSection title="What we collect">
        <p>
          <strong>Account data:</strong> email, name, hashed password, and the role you selected
          during onboarding.
        </p>
        <p>
          <strong>Saved drugs &amp; alerts:</strong> the medications and price thresholds you
          choose to track. Stored encrypted at rest and scoped to your account.
        </p>
        <p>
          <strong>Usage telemetry:</strong> aggregated, de-identified product analytics (page
          views, feature usage). No third-party advertising trackers.
        </p>
      </LegalSection>
      <LegalSection title="What we don't collect">
        <p>
          We do not collect prescription history, diagnoses, or insurance claim data unless you
          explicitly upload it. We do not fingerprint your device. We do not share data with
          advertisers.
        </p>
      </LegalSection>
      <LegalSection title="How we use it">
        <p>
          To deliver the product (price search, alerts, AI explanations), maintain security, and
          improve features. AI prompts are processed by our model providers under
          zero-data-retention agreements.
        </p>
      </LegalSection>
      <LegalSection title="Your rights">
        <p>
          You can export, correct, or delete your data at any time from your dashboard. We honor
          GDPR, CCPA, and HIPAA-aligned data subject access requests within 30 days.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          Privacy questions: <span className="font-mono">privacy@pharmatrack.ai</span>
        </p>
      </LegalSection>
    </LegalPage>
  ),
});
