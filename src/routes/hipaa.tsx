import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, LegalSection } from "@/components/legal-page";

export const Route = createFileRoute("/hipaa")({
  head: () => ({
    meta: [
      { title: "HIPAA Notice — PharmaTrack AI" },
      {
        name: "description",
        content:
          "How PharmaTrack AI handles Protected Health Information under HIPAA, including BAAs, encryption, and audit logging.",
      },
    ],
  }),
  component: () => (
    <LegalPage eyebrow="Compliance" title="HIPAA Notice of Privacy Practices" updated="May 1, 2026">
      <LegalSection title="Scope">
        <p>
          When PharmaTrack AI acts as a Business Associate (e.g., for pharmacy, enterprise plan, or
          health system customers), this notice describes our obligations under the Health
          Insurance Portability and Accountability Act of 1996 (HIPAA).
        </p>
      </LegalSection>
      <LegalSection title="Safeguards">
        <p>
          <strong>Encryption.</strong> AES-256 at rest, TLS 1.3 in transit. PHI is segregated from
          non-PHI workloads and encrypted with per-tenant keys.
        </p>
        <p>
          <strong>Access controls.</strong> Role-based access, row-level security on every PHI
          table, mandatory MFA for staff, and quarterly access reviews.
        </p>
        <p>
          <strong>Audit logging.</strong> Every PHI read and write is logged to an immutable audit
          trail retained for 6 years.
        </p>
      </LegalSection>
      <LegalSection title="Business Associate Agreements">
        <p>
          We sign a BAA with every covered-entity customer and every subprocessor that may touch
          PHI. A current list of subprocessors is available on request.
        </p>
      </LegalSection>
      <LegalSection title="AI processing">
        <p>
          We never send PHI to AI providers without an executed BAA and zero-data-retention
          configuration. Pricing-explanation prompts contain only de-identified drug + pharmacy
          metadata.
        </p>
      </LegalSection>
      <LegalSection title="Breach notification">
        <p>
          In the unlikely event of a breach, we notify affected customers within 24 hours of
          confirmation and provide forensic timelines, scope, and remediation within 7 days, well
          ahead of the 60-day HIPAA window.
        </p>
      </LegalSection>
      <LegalSection title="Your rights">
        <p>
          You may request access to, amendment of, or accounting of disclosures of your PHI. Submit
          requests to <span className="font-mono">privacy@pharmatrack.ai</span> with verification.
        </p>
      </LegalSection>
    </LegalPage>
  ),
});
