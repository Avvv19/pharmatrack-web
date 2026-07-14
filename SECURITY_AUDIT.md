# Security Hardening Audit

Date: 2026-07-13
Scope: entire repository as it exists on `main` at audit time.
Method: static scan (`rg` for known secret prefixes, JWT patterns, unsafe
sinks), plus targeted review of every edge function, RLS policy grant,
route boundary, and CORS header.

## Executive Summary

**No hardcoded secrets, service keys, or credentials were found in the
current repository state.** The prior tracked `.env` has already been
removed and replaced with `.env.example`; `.gitignore` blocks re-adding
env files. The repository owner reports that the previously exposed Resend
credential has been revoked or rotated.

All backend secrets are read from runtime environment (`Deno.env.get`
in edge functions, `process.env` inside server-function handlers). No
`SUPABASE_SERVICE_ROLE_KEY` or Resend key is referenced from any
browser-reachable file. RLS is enabled on every user-owned `public`
table with policies scoped to `auth.uid()` or the `has_role` gate.

Remaining findings are all **Low/Informational** and listed below.

## Secret Exposure Scan

Patterns searched (case-sensitive where applicable):
`sk-*`, `sk_live`, `sk_test`, `rk_live`, `AKIA[0-9A-Z]{16}`,
`AIza[…]`, `ghp_*`, `xox[bap]-*`, `re_*`, three-segment JWTs,
`password = "…"`, literal `service_role` keys.

**Result:** zero real credential matches outside of migrations/config
that legitimately reference role *names* (not keys).

Legitimate service-role references (grants + env reads, not values):
- `src/integrations/supabase/client.server.ts` — reads
  `process.env.SUPABASE_SERVICE_ROLE_KEY` inside the client factory. ✓
- `supabase/functions/*/index.ts` — `Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")`. ✓
- `supabase/migrations/*.sql` — `GRANT … TO service_role` and
  `auth.role() = 'service_role'` guards. ✓

`src/lib/public-env.ts` intentionally contains three publishable tokens
(Sentry DSN, PostHog project key `phc_*`, Mapbox public token `pk.*`).
All three are designed to be browser-visible; they are documented as
such and rate-limited/origin-scoped server-side by their providers. ✓

## VITE_* Exposure Review

Variables prefixed `VITE_` (bundled into the browser):
- `VITE_SUPABASE_URL` — public URL. Safe.
- `VITE_SUPABASE_PUBLISHABLE_KEY` — publishable/anon key. Safe.
- `VITE_SUPABASE_PROJECT_ID` — public identifier. Safe.

No sensitive secret is exposed via `VITE_*`. ✓

## Edge Function Review

| Function | Auth | Input validation | Errors leaked | Notes |
| --- | --- | --- | --- | --- |
| `system-diagnostics` | `verify_jwt=false` + internal `system_admin` check | n/a (GET) | No | ✓ |
| `dispatch-emails` | `verify_jwt=false` + `x-dispatch-secret` header must equal `SUPABASE_SERVICE_ROLE_KEY` | Escapes HTML in every template | No | ✓ Daily cap 90; retry cap 3 |
| `explain-price-difference` | JWT verified (default) + per-user rate limit + daily call cap | UUID regex on drug_id/pharmacy ids | Falls back to deterministic template on LLM failure | ✓ |
| `find-alternatives` | JWT verified (default) | `^[0-9a-f-]{36}$` regex on drug_id | Returns generic 400/500 | ✓ |
| `ingest-fda-ndc` | `requireSystemAdmin` | n/a (admin trigger) | No | ✓ |
| `ingest-nadac` | `requireSystemAdmin` | n/a | No | ✓ |
| `enrich-rxnorm` | `requireSystemAdmin` | n/a | No | ✓ |
| `seed-rag-kb` | `requireSystemAdmin` | n/a | No | ✓ |

CORS: every function returns `Access-Control-Allow-Origin: *`. Safe for
JSON responses that require a valid bearer or `x-dispatch-secret` —
browsers still cannot forge those from another origin.

## Unsafe HTML / XSS

Single `dangerouslySetInnerHTML` occurrence: `src/components/ui/chart.tsx:73`.
It injects a CSS variable block derived from the developer-defined
`ChartConfig` object; no user input touches the string. **Safe.**

No `eval(`, `new Function(`, or `innerHTML =` assignments in app code.

## SQL Injection

Every DB access goes through the Supabase JS client (parameterised).
No raw string concatenation into SQL in edge functions or server
functions. Migrations use static SQL. ✓

## Authentication / Authorization

- `_authenticated/` layout gates the whole subtree; `admin.*` routes
  also check `has_role(auth.uid(), 'system_admin')` in `beforeLoad`.
- `has_role` is `SECURITY DEFINER` with fixed `search_path = public`.
- `public.system_config` SELECT policy uses `has_role(…, 'system_admin')`
  (recent hardening — previously `authenticated` had blanket read).
- Roles live in `public.user_roles`, **not** on `profiles`.

## Row Level Security

Verified via table listing: every table in `supabase-tables` context
has ≥1 policy except `rate_limits`, which is written only by the
`check_rate_limit` `SECURITY DEFINER` function — direct API access is
blocked because `public.rate_limits` has no grants to `anon` /
`authenticated` for `INSERT/UPDATE` (only sequence USAGE for the
function). ✓

## Input / Output Validation

- Edge functions parse JSON body inside `try/catch`, validate shape,
  return 400 with a generic message on failure.
- Server functions use `createServerFn().inputValidator(...)` (zod)
  before hitting the handler.
- No stack traces are returned to the client from any handler
  reviewed.

## Rate Limiting

- `public.check_rate_limit(key, max, window)` used on
  `/api/public/ai/explain-price` and the Explain function.
- Resend dispatcher: hard 90/day cap enforced in `dispatch-emails`.
- No explicit rate limit on `find-alternatives`; JWT + 24h cache
  provide practical throttling.

## Audit Logging

`governance.audit_log` populated via `audit_table_change` /
`audit_auth_signup` triggers with hash-chain verification
(`verify_audit_chain`). ✓

## Dependency Review

Not run in this pass (requires `code--dependency_scan`). Recommend
running before every release; see `SECURITY.md` incident-response
step for rotation guidance.

## Production Build Exposure

`vite.config.ts` does not inline `process.env.*`. Server-only modules
are import-guarded (`*.server.ts` blocked from client bundles by name;
`src/integrations/supabase/client.server.ts` is loaded lazily inside
handler bodies of `.functions.ts`). ✓

---

## Findings

### Critical
_None._

### High
_None._

### Medium

**M1 · `find-alternatives` has no per-user rate limit**
- File: `supabase/functions/find-alternatives/index.ts`
- Risk: An authenticated user can call the LLM path repeatedly on
  cache misses. Cost, not data-exposure.
- Fix: wrap the LLM branch with `check_rate_limit(user_id::text, 20, 3600)`.

### Low

**L1 · Edge-function `Access-Control-Allow-Origin: *`**
- Files: all files under `supabase/functions/*/index.ts`.
- Risk: none for endpoints that require a bearer / dispatch secret;
  informational only.
- Fix: tighten to your production origin if you later add
  cookie-authenticated cross-origin callers.

**L2 · Resend `FROM` uses `onboarding@resend.dev`**
- File: `supabase/functions/dispatch-emails/index.ts:23`
- Risk: emails to non-owner recipients return 403 from Resend; not a
  security issue, but a deliverability/production-readiness gap
  already tracked in the file's TODO.
- Fix: verify a custom domain in Resend and swap the `FROM`.

**L3 · Remote `.env` history replacement pending review**
- A cleaned mirror was created with `git-filter-repo` and contains no
  reachable `.env` objects. The remote `main` history is unchanged until
  the owner reviews the impact and explicitly approves the required
  force-push.

### Informational (verified, not an issue)

- `dangerouslySetInnerHTML` in `src/components/ui/chart.tsx` — static
  CSS variables only, no user input.
- `SECURITY DEFINER` functions listed in project memory are
  intentional and reviewed.
- Publishable tokens in `src/lib/public-env.ts` (Sentry / PostHog /
  Mapbox) are safe by design.

---

## Verified-Absent Checklist

| Concern | Result |
| --- | --- |
| Hardcoded API keys, tokens, passwords | Verified absent |
| Committed `.env` with real values | Verified absent (current tree) |
| Service-role key in browser bundle / `VITE_*` | Verified absent |
| Raw SQL string concatenation | Verified absent |
| `eval` / `new Function` / user-content `innerHTML` | Verified absent |
| Stack traces in API responses | Verified absent in reviewed functions |
| Missing RLS on user-owned tables | Verified absent |
| Auth bypass on `admin.*` routes / privileged edge functions | Verified absent |
