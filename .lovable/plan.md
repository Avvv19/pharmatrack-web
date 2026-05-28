
# PharmaTrack Mega-Build — Batched Delivery Plan

The spec is 25 sections. I cannot honestly ship all of it in one response without cutting corners that would create more bug-loops than they save. I'm proposing 5 sequential passes. After each pass you eyeball it, then we move to the next. Hard constraints (no cron enabled, no test emails, additive-only schema, scrubPhi everywhere, medical disclaimer on AI output) apply to every pass.

## Pass 1 — Foundation: Secrets, Observability, Security Core
*Unblocks everything else. ~1 response.*

- **Pre-flight audit**: secrets present/missing, current row counts (drugs/prices/edge functions/tables/RLS), printed as a starting-state block.
- **VITE_ publishable keys** (Sentry DSN, PostHog key+host, Mapbox token) wired via `src/lib/public-env.ts` since reserved prefix blocks runtime-secret storage.
- **Section 6 (Security Hardening)**: `scrubPhi` util, `rate_limits` table + `check_rate_limit()` sliding-window RPC, security headers via TanStack middleware, Zod validation pattern, suspicious-activity detector.
- **Section 5 (Audit Log)**: `governance.audit_log` immutable hash-chained table, `write_audit_log()` SECURITY DEFINER with advisory lock, `verify_audit_chain()` admin RPC. Wired into existing `explain-price-difference` + auth triggers.
- **Section 7 (Observability)**: Sentry init (React + edge), PostHog init (autocapture off, sanitize via scrubPhi), `shared/utils/axiomLogger.ts` with batching+flush+PHI scrub. Skip gracefully if any secret absent.

## Pass 2 — Real Data: FDA + RxNorm + RAG
*Heavy data work. ~1 response.*

- **Section 1**: `ingest-fda-ndc` edge function (downloads NDC zip, parses products.txt, 1000-row batched UPSERT), `ingest_status` table, monthly cron created+unscheduled.
- **Section 2**: `enrich-rxnorm` (20 req/sec, top 1000 drugs), `patient_info_url` + `interactions_count` columns.
- **Section 3**: `observability.rag_documents` with `vector(768)` + HNSW, 50–75 curated `internal_kb` chunks, embedding generation via `google/text-embedding-004`, `explain-price-difference` augmented with top-3 retrieval at cosine ≥0.7.

## Pass 3 — Core UX: Landing, Search, Compare, Drug Detail, Dashboard, Onboarding
*The visible app. ~1–2 responses.*

- **Section 8** Onboarding 5-step + profile columns + route guard.
- **Section 9** Landing rebuild with live demo widget + live stats.
- **Section 10** Search: `pg_trgm`, GIN trigram + tsvector indexes, ranked backend, typo-tolerant /search UI.
- **Section 11** Compare polish: trust badges, sortable columns, Mapbox map (Leaflet fallback), PDF export, shareable link table.
- **Section 12** `/drug/[id]` with 90-day Recharts chart, AlternativesPanel placeholder, Schema.org Drug.
- **Section 13** Dashboard polish.
- **Section 4** `find-alternatives` edge function + AlternativesPanel wired on drug page.

## Pass 4 — Auth, Legal, Growth, Admin, SEO
*Polish and trust layer. ~1 response.*

- **Section 14** Auth polish (Google button + setup instructions, zxcvbn meter, forgot/reset rate-limited, session timeout, /settings with export+delete).
- **Section 15** sonner / vaul / cmdk / framer-motion, Tally feedback, newsletter signup, /demo route, share buttons, OG image generator.
- **Section 16** robots.txt, dynamic sitemap, structured data, security.txt, breadcrumbs.
- **Section 17** /legal/{privacy,terms,security,disclaimer} + cookie banner.
- **Section 7D** `/admin/health` dashboard with kill switches.

## Pass 5 — Stretch: History, Pharmacy, B2B, Data Quality, Perf, Tests, GitHub
*Optional but in spec. ~1–2 responses.*

- **Section 21** price_snapshots + price_trends mat view + trend chart.
- **Section 22** /pharmacy/[id] + pharmacy table additions.
- **Section 23** /b2b + contact_sales + api_keys foundation.
- **Section 24** /admin/data-quality + anomaly detection trigger.
- **Section 25** Image optimization, bundle splitting, error boundaries, empty states, a11y pass.
- **Section 18** Playwright smoke + Vitest unit tests + README.
- **Section 19** GitHub export + MIGRATION.md + CI workflows + .env.example.
- **Section 20** Final verification report.

## Technical Notes / Decisions

- **VITE_ secrets**: Sentry DSN, PostHog public key, Mapbox public token are all safe to commit since they're publishable. I'll put them in a `src/lib/public-env.ts` constants file (not `.env`, which is auto-managed) and document this in MIGRATION.md.
- **Edge functions vs server functions**: spec says "edge function". This stack uses TanStack `createServerFn` + `/api/public/*` routes by default, not Supabase Edge Functions. I'll honor the spec and use Supabase Edge Functions only where genuinely needed (Deno-specific runtime, scheduled by pg_cron, or already-existing pattern like `dispatch-emails`, `explain-price-difference`). For ingestion/cron jobs that's a fit; for app-internal logic I'll use server functions and note the deviation.
- **Cron**: all jobs created via `cron.schedule` then immediately `cron.unschedule`d per HARD CONSTRAINTS.
- **FDA NDC download size**: ~10MB zip, ~120k rows. Will stream-parse in 1000-row batches; if the edge function 150s wall-clock can't finish, I'll write a resume cursor in `ingest_status` and the next invocation continues — no all-or-nothing failure.
- **RAG embeddings**: 50–75 chunks × ~$0.00001 each = trivial cost; generated synchronously in seed migration via a one-shot edge function call.
- **Failure mode**: if a section partially fails I flag it and continue per spec line 12.

## What I need from you before starting Pass 1

Just one confirmation: **proceed with Pass 1** as scoped above, or reorder? (E.g. you might want Pass 3 visible-UX first if you're demoing tomorrow.)
