# PharmaTrack Web

PharmaTrack is an AI-assisted personal full-stack portfolio prototype for exploring pharmaceutical price comparison, deterministic trust scoring, authenticated application flows, data-access controls, audit-oriented records, diagnostics, and constrained AI explanations.

It is not a commercial product, healthcare provider system, pricing authority, compliance-certified application, or source of medical advice. There are no claimed external users, customer pilots, production traffic, payer/pharmacy contracts, or realized savings.

## Authorship and ownership

Substantial scaffolding and code were generated with Lovable/gpt-engineer tooling. The repository should therefore not be presented as wholly hand-authored. The defensible ownership story is product direction, requirements, architecture decisions, review, testing, debugging, integration, and verified modifications. Commit volume is not used as an authorship or maturity metric.

## Implemented scope

- React 19, TypeScript, TanStack Start, and Vite application
- Supabase/PostgreSQL schema and migrations
- Authentication and role-oriented application routes
- Row-level-security policies and server-side service-role handling
- Deterministic pricing and trust-score logic
- Audit, consent, suspicious-activity, and diagnostic data structures
- Sentry and PostHog integrations
- AI explanation paths constrained by application data

Implemented controls demonstrate engineering patterns only. They do not establish HIPAA compliance or authorization to process protected health information.

## Local setup

```bash
npm install
copy .env.example .env  # Windows
# cp .env.example .env  # macOS/Linux
npm run dev
```

Provide only disposable development values. Never commit `.env`, service-role credentials, provider keys, or production data.

## Validate

```bash
npm run lint
npm run build
```

The repository does not currently define an automated unit/integration test script. Administrative diagnostics are useful application checks but are not a substitute for a repeatable test suite.

## Security status

The previously exposed Resend credential is reported revoked or rotated by the repository owner. Current code uses a managed `RESEND_API_KEY` runtime secret, and no active key is present in tracked files. A cleaned history rewrite has been prepared locally for review; the remote `main` history has not been force-pushed.

See [SECURITY_REMEDIATION.md](SECURITY_REMEDIATION.md) for commands, results, deployment-verification boundaries, and the remaining review decision.

## Limitations

- No external security assessment or compliance certification
- No production data-source freshness guarantee
- No automated test suite in `package.json`
- AI-assisted codebase requiring careful human review
- Remote historical objects remain reachable until the reviewed history rewrite is adopted; provider revocation remains required regardless.

## Future work

- Confirm provider-side credential revocation/rotation
- Add unit and integration tests for pricing, authorization, and server routes
- Add CI secret scanning and dependency review
- Record a reproducible local setup and diagnostic report
- Replace healthcare compliance language in application copy with precise control descriptions and disclaimers
