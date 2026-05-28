# PharmaTrack AI — Migration Guide

This document captures everything needed to re-deploy this project on a fresh Lovable Cloud (or self-hosted Supabase) instance.

## 1. Secrets

### Runtime secrets (Project Settings → Secrets)

| Name | Used by | Notes |
|---|---|---|
| `LOVABLE_API_KEY` | Edge functions calling AI Gateway | Auto-managed by Lovable |
| `RESEND_API_KEY` | `dispatch-emails` | Optional. Free tier capped at 100/day; dispatcher enforces 90/day |
| `AXIOM_TOKEN` | Edge functions, `axiomLogger` | Skip → no log shipping |
| `AXIOM_DATASET` | Edge functions | Default dataset name |
| `AXIOM_ORG_ID` | Edge functions | Required by Axiom ingest |
| `POSTHOG_API_KEY` | Server-side analytics | Optional |
| `FDA_API_KEY` | `ingest-fda-ndc` | Optional but recommended (raises rate limit 240/min → 240k/day) |
| `SENTRY_DSN` | Server error capture | Frontend uses the publishable DSN in `src/lib/public-env.ts` |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_PUBLISHABLE_KEY` | Auto-injected | Do not set manually |

### Publishable keys (committed in `src/lib/public-env.ts`)

These are scoped browser tokens and are NOT secrets:

- `SENTRY_DSN` (frontend project DSN)
- `POSTHOG_KEY` (`phc_*` ingestion key) + `POSTHOG_HOST`
- `MAPBOX_TOKEN` (`pk.*`, origin-scoped)

To rotate: edit `src/lib/public-env.ts` AND the matching runtime secret.

## 2. Database

All schema changes live in `supabase/migrations/` and run in lexicographic order.

### Tables (public schema)

- `drugs`, `pharmacies`, `prices` — core catalog (public read)
- `profiles`, `user_roles`, `organizations` — auth scaffolding
- `alerts`, `saved_drugs`, `consent_records` — per-user data
- `email_outbox` — Resend dispatch queue
- `rate_limits` — sliding-window counters
- `ingest_status` — long-running ingest cursors
- `suspicious_activity` — flagged auth/abuse events
- `system_config` — runtime kill switches
- `price_snapshots` — historical pricing for trend charts
- `price_anomalies` — data-quality flags
- `contact_sales` — public B2B form inbox

### Custom schemas

- `governance.audit_log` — append-only, hash-chained admin audit trail
- `observability.rag_documents` — vector(768) HNSW-indexed KB
- `observability.ai_explanations` — cached AI explanation responses
- `observability.find_alternatives_cache` — cached alternatives lookups (corresponds to spec-name `ai_alternatives`)

### RLS posture

- All user-owned tables: `auth.uid() = user_id` policies for SELECT/INSERT/UPDATE/DELETE
- Catalog tables (`drugs`, `pharmacies`, `prices`): public SELECT, no writes from clients
- Admin tables: gated by `has_role(auth.uid(), 'system_admin')`
- `contact_sales`: anyone may INSERT; only `system_admin` may SELECT

## 3. SECURITY DEFINER functions — and why each is intentional

Per project memory, the following 0028/0029 linter warnings are pre-approved:

| Function | Why SECURITY DEFINER |
|---|---|
| `public.handle_new_user` | Trigger on `auth.users`; must run as owner to write `profiles` |
| `public.set_updated_at` | Generic trigger; needs owner privileges on every table |
| `public.has_role(uuid, app_role)` | RLS gate; must bypass `user_roles` RLS without recursion |
| `public.check_rate_limit(...)` | Public routes need anon-callable IP throttle |
| `governance.verify_audit_chain` | Self-gates to `system_admin` internally |
| `governance.write_audit_log` | Trigger-driven; must insert into immutable `audit_log` |
| `public.rate_ai_explanation(...)` | User feedback path, owner-scoped via `auth.uid()` |
| `public.audit_table_change()` | Trigger fanout into `governance.audit_log` |
| `public.audit_auth_signup()` | Trigger on `auth.users`; cannot be invoker |
| `public.insert_rag_document(...)` | Crosses schema boundary into `observability` |
| `public.list_rag_topics()` | Exposes aggregated KB metadata only |
| `public.upsert_alternatives_cache(...)` | Edge-function cache write into `observability` |
| `public.get_alternatives_cache(...)` | Sibling read RPC for cache |
| `public.insert_ai_explanation(...)` | **AI caching fix** — wraps `observability.ai_explanations` insert because the schema is not exposed via PostgREST |
| `public.get_ai_explanation_cache(...)` | Companion read RPC |
| `public.count_ai_explanations_since(ts)` | Used by `system-diagnostics` |
| `public.check_price_alerts()` | Cron-callable; runs as service |

**Do NOT "fix" these by switching to SECURITY INVOKER** — that breaks the RLS bypass required for trigger-driven audit logging and cross-schema cache writes.

## 4. AI explanation caching pattern (important)

The `observability` schema is not exposed via PostgREST. Edge functions
that need to read/write cached AI responses MUST go through the
`public.insert_ai_explanation` / `public.get_ai_explanation_cache`
SECURITY DEFINER RPCs, not direct `.schema("observability").from(...)`
calls. Same pattern applies to `find_alternatives_cache` via
`public.upsert_alternatives_cache` / `public.get_alternatives_cache`.

## 5. Edge functions

Deployed automatically by Lovable. All ship with `verify_jwt = true` except:

- `system-diagnostics` — `verify_jwt = false` (enforces `system_admin` in-code; allows service-role invocation for ops)

| Function | Purpose |
|---|---|
| `dispatch-emails` | Resend dispatcher with 90/day sentinel |
| `explain-price-difference` | AI explanation with RAG augmentation + cache |
| `find-alternatives` | RxNorm-based alternatives + AI rationale |
| `ingest-fda-ndc` | Streaming NDC product import (resumable cursor) |
| `enrich-rxnorm` | Top-N drug RxNorm CUI enrichment (20 req/s) |
| `seed-rag-kb` | One-shot KB embedding generation via `google/text-embedding-004` |
| `system-diagnostics` | 25-check build verification, system_admin only |

## 6. Cron jobs

**ALL CRON JOBS ARE PAUSED in development.** Per project memory, never re-enable:

- `check-price-alerts-hourly`
- `dispatch-emails-every-5min`

Re-enable only with explicit user instruction in production.

## 7. Observability

- **Sentry** (frontend + edge): scrubbed via `scrubPhi` in `beforeSend`
- **PostHog** (frontend): autocapture disabled, sanitize via `scrubPhi`
- **Axiom** (edge functions): batched logger in `supabase/functions/_shared/axiomLogger.ts`
- **PHI scrubbing**: every log payload passes through `src/lib/scrub-phi.ts` or `supabase/functions/_shared/scrubPhi.ts`. Patterns covered: email, phone, SSN, credit card, plus keyed fields (mrn, dob, address, etc.)

## 8. Pages / Routes added in this build

Public:
- `/`, `/search`, `/compare`, `/drug/:id`, `/formulary`, `/pricing`, `/about`, `/api`
- `/auth`, `/forgot-password`, `/reset-password`, `/onboarding`
- `/upload-prescription`, `/b2b`
- `/privacy`, `/terms`, `/security`, `/hipaa`
- `/sitemap.xml`

Authenticated (`_authenticated/`):
- `/dashboard`, `/settings`, `/pharmacy`, `/enterprise`
- `/admin`, `/admin/diagnostics`, `/admin/data-quality`

Server routes:
- `/api/public/ai/explain-price`

## 9. Local development

```bash
bun install
bun run dev
```

Database/auth/secrets are managed by Lovable Cloud — no local Supabase needed.

## 10. Re-running the build verification

Visit `/admin/diagnostics` while logged in as a `system_admin` user, or:

```bash
curl -X POST "$SUPABASE_URL/functions/v1/system-diagnostics" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"
```

Returns a JSON report of 25 checks across data layer, integrity, AI pipeline, observability, rate limiting, schema, and edge functions.
