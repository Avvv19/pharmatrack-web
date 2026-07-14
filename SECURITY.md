# Security Policy

## Reporting a Vulnerability

Email the maintainer privately. Do not open a public GitHub issue for security
reports. Include reproduction steps, impact, and any relevant logs (scrub PHI
before sending).

We aim to acknowledge within 48 hours and ship a fix or mitigation within
7 days for High/Critical issues.

## Secret Management

Secrets are **never** committed to the repository.

The previously exposed Resend credential is reported revoked or rotated by
the repository owner. Replacement values belong only in the managed runtime
secret store; never copy them into issues, logs, screenshots, fixtures, or
documentation.

| Secret | Where it lives | Read from |
| --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Lovable Cloud runtime secrets | Edge functions (`Deno.env`), server functions only |
| `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_URL` | Runtime + `VITE_*` twin for browser | Server functions via `process.env`, browser via `import.meta.env.VITE_*` |
| `RESEND_API_KEY` | Lovable Cloud runtime secret | `dispatch-emails` edge function only |
| `LOVABLE_API_KEY` | Auto-provisioned runtime secret | Edge functions and server functions |
| `AXIOM_TOKEN`, `AXIOM_DATASET`, `AXIOM_ORG_ID` | Runtime secrets | `_shared/axiomLogger.ts` |
| `SENTRY_DSN`, `POSTHOG_KEY`, `MAPBOX_TOKEN` | `src/lib/public-env.ts` (publishable by design) | Browser |

Rules:
- `SUPABASE_SERVICE_ROLE_KEY` **must never** appear in any `VITE_*` variable,
  frontend bundle, log line, or API response.
- `.env` is git-ignored (`.env`, `.env.*`, allow `!.env.example`). Only
  `.env.example` (variable names, no values) is committed.
- Rotate any secret that ever appeared in git history. Purging history alone
  is not sufficient once a secret has been pushed.

## Deployment Requirements

Before promoting to production, verify:

1. All runtime secrets listed above are set in the target environment.
2. Database migrations have been applied and RLS is enabled on every
   `public` table containing user-owned data.
3. `verify_jwt` in `supabase/config.toml` is `false` **only** for functions
   that authorize the caller internally:
   - `system-diagnostics` (role check for `system_admin`)
   - `dispatch-emails` (requires `x-dispatch-secret` header)
4. Cron jobs are enabled only when intended (`check-price-alerts-hourly`,
   `dispatch-emails-every-5min`). They stay paused in development.
5. Custom Resend domain is verified and `FROM` in `dispatch-emails` no
   longer uses `onboarding@resend.dev`.

## Environment Variables

See `.env.example` for the full list. Naming rules:

- `VITE_*` — safe to ship to the browser. Never put a service-role key,
  Resend key, or any write-capable secret here.
- Bare names (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`,
  etc.) — server-only. Read inside handlers, never at module scope of
  browser-reachable code.

## Access Control Model

- **Public routes** (`/`, `/drug/$id`, `/compare`, `/data-sources`, etc.) —
  anyone can read. RLS + narrow `TO anon` SELECT policies enforce this.
- **`_authenticated/*`** — signed-in users only. Gated by
  `src/routes/_authenticated/route.tsx`.
- **`_authenticated/admin.*`** — requires `system_admin` role via
  `has_role(auth.uid(), 'system_admin')`. Enforced both in route
  `beforeLoad` and in `public.system_config` RLS.
- **Edge functions** — `system-diagnostics`, `ingest-fda-ndc`,
  `enrich-rxnorm`, `seed-rag-kb`, `ingest-nadac` gate on `system_admin` via
  `supabase/functions/_shared/requireAdmin.ts`.
- **Roles** are stored in `public.user_roles` (never on `profiles`) and
  checked via the security-definer function `public.has_role`.

## Rate Limiting

- `public.check_rate_limit(key, max, window_seconds)` — used by
  `/api/public/ai/explain-price` and other public endpoints.
- Resend dispatcher hard-caps at 90/day (Resend free tier: 100/day) with
  in-band warning and cap-reached admin alerts.

## Audit Logging

- `governance.audit_log` records privileged mutations with a hash chain
  (`verify_audit_chain()` detects tampering).
- Triggers `audit_table_change` and `audit_auth_signup` populate it
  automatically for sensitive tables.

## Incident Response

1. **Rotate** the compromised credential in Lovable Cloud secrets
   (`RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`, etc.).
   For `LOVABLE_API_KEY` use `lovable_api_key--rotate_lovable_api_key`.
2. **Revoke** any external tokens (Resend, Sentry, PostHog, Mapbox) via
   the provider dashboard.
3. **Purge** the value from git history (`git filter-repo` / BFG) if it
   was ever committed. Review the rewrite impact before any force-push and
   re-run the hosted Gitleaks workflow to confirm.
4. **Investigate**: query `governance.audit_log` for actions during the
   exposure window; query `public.suspicious_activity` for anomalies.
5. **Communicate**: notify affected users per the DPA/HIPAA obligations
   in `/privacy` and `/hipaa` if PHI is implicated.
6. **Post-mortem**: file an entry describing root cause and the control
   added to prevent recurrence.

## Security Best Practices for Contributors

- Validate every server-function and edge-function input with `zod` (or
  equivalent). Never trust query params or JSON bodies.
- Use `requireSupabaseAuth` for user-scoped server functions; use
  `supabaseAdmin` only after verifying the caller's role.
- Never return provider stack traces or raw errors to the client. Log
  server-side, return a generic message.
- Never `dangerouslySetInnerHTML` user-supplied content. The one existing
  use (`src/components/ui/chart.tsx`) injects a static CSS variable block
  derived from developer-defined chart configs — no user input.
- Keep CORS `*` only on public read-only edge endpoints; tighten
  `Access-Control-Allow-Origin` if you add authenticated mutating
  endpoints callable cross-origin.
- Run `bun audit` (or the dependency scanner) before every release.
