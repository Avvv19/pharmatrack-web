import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, LegalSection } from "@/components/legal-page";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — PharmaTrack AI" },
      { name: "description", content: "Terms governing use of PharmaTrack AI." },
    ],
  }),
  component: () => (
    <LegalPage eyebrow="Legal" title="Terms of Service" updated="May 1, 2026">
      <LegalSection title="Acceptance">
        <p>
          By creating an account or using PharmaTrack AI, you agree to these terms. If you don't
          agree, don't use the service.
        </p>
      </LegalSection>
      <LegalSection title="Not medical advice">
        <p>
          PharmaTrack AI surfaces pricing intelligence. It is <strong>not</strong> a substitute for
          medical advice, diagnosis, or treatment from a licensed clinician. Always confirm
          medication availability and clinical appropriateness with your prescriber and pharmacist.
        </p>
      </LegalSection>
      <LegalSection title="Pricing data accuracy">
        <p>
          Prices are aggregated from partner feeds, public datasets (CMS NADAC), and crowd-sourced
          reports. Every price ships with a deterministic trust score. Pharmacies may charge
          different amounts at the point of sale; always confirm before purchasing.
        </p>
      </LegalSection>
      <LegalSection title="Acceptable use">
        <p>
          No scraping, no automated bulk requests outside the Enterprise API, no reverse
          engineering, no resale of pricing data without a written agreement.
        </p>
      </LegalSection>
      <LegalSection title="Subscriptions">
        <p>
          Free tier is free forever. Pro and Enterprise subscriptions auto-renew until cancelled.
          You can cancel anytime from your dashboard; access continues to the end of the billing
          period.
        </p>
      </LegalSection>
      <LegalSection title="Limitation of liability">
        <p>
          To the maximum extent permitted by law, PharmaTrack AI is provided "as is." We are not
          liable for indirect, incidental, or consequential damages arising from use of the
          service.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          Legal: <span className="font-mono">legal@pharmatrack.ai</span>
        </p>
      </LegalSection>
    </LegalPage>
  ),
});
