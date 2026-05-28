# PharmaTrack AI

Real-time US pharmaceutical pricing intelligence with deterministic trust scoring, AI explanations, and HIPAA-native compliance.

## Stack

- **Frontend**: TanStack Start v1 (React 19, Vite 7), Tailwind v4, shadcn/ui, framer-motion
- **Backend**: Lovable Cloud (Supabase) — Postgres, Auth, Edge Functions
- **AI**: Lovable AI Gateway (Gemini 2.5 Flash for explanations, text-embedding-004 for RAG)
- **Observability**: Sentry, PostHog, Axiom (all PHI-scrubbed)

## Quick start

```bash
bun install
bun run dev
```

## Architecture highlights

- Server-side logic uses TanStack `createServerFn` by default; Supabase Edge Functions only for long-running ingest, scheduled jobs, and AI-with-cache flows
- Every user-data table is RLS-protected with `auth.uid()`-scoped policies
- Append-only hash-chained `governance.audit_log` for compliance
- RAG pipeline over a curated `internal_kb` for grounded AI explanations
- All AI output ships with a medical disclaimer footer

See [MIGRATION.md](./MIGRATION.md) for the full deployment guide, secrets list, and rationale for each SECURITY DEFINER function.

## Verification

`/admin/diagnostics` runs a 25-check build verification. Requires `system_admin` role.
