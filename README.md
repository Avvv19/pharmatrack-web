<div align="center">

# 💊 PharmaTrack Web

### Healthcare Pricing Intelligence Platform

![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg?logo=typescript)
![TanStack](https://img.shields.io/badge/TanStack_Start-v1-FF4154.svg)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_Auth-3ECF8E.svg?logo=supabase)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4.svg?logo=tailwindcss)
![HIPAA](https://img.shields.io/badge/HIPAA-Compliant-green.svg)

Real-time US pharmaceutical pricing intelligence with deterministic trust scoring, AI-powered explanations, and HIPAA-native compliance.

[Quick Start](#quick-start) · [Architecture](#architecture) · [API Reference](#api-reference) · [Compliance](#compliance--security)

</div>

---

## Architecture

```
╔══════════════════════════════════════════════════════════════════════════╗
║              PHARMATRACK WEB — FULL SYSTEM ARCHITECTURE                  ║
╠══════════════════════════════════════════════════════════════════════════╣
║                                                                          ║
║  [A] EXPERIENCE LAYER (TanStack Start v1 + React 19)                     ║
║  ┌───────────────┐  ┌───────────────┐  ┌──────────────┐  ┌───────────┐  ║
║  │  Consumer Web │  │  Pharmacy B2B │  │  Enterprise  │  │   Admin   │  ║
║  │  (Search,     │  │  Portal       │  │  Portal      │  │  Console  │  ║
║  │   Compare,    │  │  (Dashboard,  │  │  (API Docs,  │  │  (Diag-   │  ║
║  │   Drug Pages) │  │   Analytics)  │  │   Pricing)   │  │   nostics)│  ║
║  └───────┬───────┘  └───────┬───────┘  └──────┬───────┘  └─────┬─────┘  ║
║          └──────────────────┴─────────────────┴────────────────┘        ║
║                                      │                                   ║
║  [B] SERVER LAYER (TanStack createServerFn)                              ║
║  ┌──────────────────────────────────────────────────────────────────┐    ║
║  │  Auth Guards │ RLS Enforcement │ Rate Limiting │ PHI Scrubbing   │    ║
║  └──────────────────────────────┬───────────────────────────────────┘    ║
║                                 │                                        ║
║  [C] SUPABASE BACKEND (Postgres + Auth + Edge Functions)                 ║
║  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐       ║
║  │  Auth    │ │  Drugs   │ │Pharmacies│ │  Prices  │ │  Alerts  │       ║
║  │  Service │ │    DB    │ │ Registry │ │  Engine  │ │  Service │       ║
║  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘       ║
║                                                                          ║
║  [D] AI INTELLIGENCE LAYER (Lovable AI Gateway)                         ║
║  ┌──────────────────┐  ┌─────────────────┐  ┌─────────────────────┐     ║
║  │  Gemini 2.5 Flash│→ │  RAG Pipeline   │→ │  Explanation Cache  │     ║
║  │  (Explanations)  │  │  (KB Embeddings)│  │  + Medical Disclaimer│    ║
║  └──────────────────┘  └─────────────────┘  └─────────────────────┘     ║
║                                                                          ║
║  [E] COMPLIANCE & AUDIT LAYER                                            ║
║  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐       ║
║  │  PHI Detector    │  │ governance.      │  │  Consent Manager │       ║
║  │  (scrubPhi)      │  │ audit_log        │  │  (Granular)      │       ║
║  │                  │  │ (Hash-chained,   │  │                  │       ║
║  │                  │  │  append-only)    │  │                  │       ║
║  └──────────────────┘  └──────────────────┘  └──────────────────┘       ║
║                                                                          ║
║  [F] OBSERVABILITY LAYER (All PHI-Scrubbed)                             ║
║  ┌───────────────┐  ┌───────────────┐  ┌──────────────────────────┐     ║
║  │  Sentry       │  │  PostHog      │  │  Axiom (Edge Logging)    │     ║
║  │  (Errors)     │  │  (Analytics)  │  │  (Batched, PHI-safe)     │     ║
║  └───────────────┘  └───────────────┘  └──────────────────────────┘     ║
╚══════════════════════════════════════════════════════════════════════════╝
```

**Architecture principles:**
- **Server-first** — All sensitive logic uses TanStack `createServerFn`; Edge Functions handle long-running ingest, scheduled jobs, and AI-with-cache flows
- **Zero Trust Data Access** — Every user-data table is RLS-protected with `auth.uid()`-scoped policies
- **Immutable Audit Trail** — Append-only, hash-chained `governance.audit_log` with tamper detection
- **Grounded AI** — RAG pipeline over a curated internal knowledge base; all AI output includes a medical disclaimer footer
- **PHI-Safe Observability** — Every log payload passes through `scrubPhi` before reaching Sentry, PostHog, or Axiom

---

## Repository Structure

```
pharmatrack-web/
│
├── src/
│   ├── routes/                   # TanStack Router file-based routing
│   │   ├── __root.tsx            # Root layout (Sentry, PostHog, Auth)
│   │   ├── index.tsx             # Landing page
│   │   ├── search.tsx            # Drug search with real-time results
│   │   ├── compare.tsx           # Side-by-side pharmacy price comparison
│   │   ├── drug.$id.tsx          # Drug detail page + AI explanation
│   │   ├── formulary.tsx         # Insurance formulary lookup
│   │   ├── pricing.tsx           # Subscription tiers
│   │   ├── api.tsx               # Enterprise API documentation
│   │   ├── hipaa.tsx             # HIPAA compliance statement
│   │   │
│   │   ├── _authenticated/       # Auth-gated routes
│   │   │   ├── dashboard.tsx     # User dashboard + saved drugs
│   │   │   ├── settings.tsx      # Account settings
│   │   │   ├── pharmacy.tsx      # Pharmacy partner portal
│   │   │   ├── enterprise.tsx    # Enterprise API portal
│   │   │   ├── admin.tsx         # Admin console (system_admin only)
│   │   │   └── admin.diagnostics.tsx  # 25-check build verification
│   │   │
│   │   └── api/public/ai/
│   │       └── explain-price.ts  # Server-side AI proxy
│   │
│   ├── components/               # Reusable React components
│   │   ├── ui/                   # shadcn/ui base components
│   │   ├── drug/                 # Drug card, search result, detail
│   │   ├── pharmacy/             # Pharmacy map, list, comparison
│   │   ├── pricing/              # Price chart, trend, confidence badge
│   │   ├── ai/                   # AI explanation widget + disclaimer
│   │   └── layout/               # Navbar, footer, sidebar
│   │
│   ├── hooks/
│   │   ├── useDrugSearch.ts      # Debounced drug search with TanStack Query
│   │   ├── usePriceComparison.ts # Multi-pharmacy price fetch
│   │   ├── useAlerts.ts          # Price alert subscription management
│   │   ├── useAIExplanation.ts   # AI explanation with cache-first strategy
│   │   └── useAuth.ts            # Auth state + session management
│   │
│   └── lib/
│       ├── supabase.ts           # Supabase client (browser + server)
│       ├── scrub-phi.ts          # PHI scrubbing for observability
│       └── utils.ts              # cn(), formatPrice(), trustScoreColor()
│
├── supabase/
│   ├── migrations/               # SQL migration files (lexicographic order)
│   │   ├── 0001_initial_schema.sql
│   │   ├── 0002_auth_scaffold.sql
│   │   ├── 0003_user_features.sql
│   │   ├── 0004_observability.sql
│   │   └── 0005_rls_policies.sql
│   │
│   └── functions/                # Supabase Edge Functions (Deno)
│       ├── dispatch-emails/      # Resend dispatcher
│       ├── explain-price-difference/  # AI explanation + RAG + cache
│       ├── find-alternatives/    # RxNorm alternatives + AI rationale
│       ├── ingest-fda-ndc/       # Streaming FDA NDC import
│       ├── enrich-rxnorm/        # RxNorm CUI enrichment
│       ├── seed-rag-kb/          # KB embedding generation
│       ├── system-diagnostics/   # 25-check build verification
│       └── _shared/
│           ├── axiomLogger.ts    # Batched Axiom log shipping
│           └── scrubPhi.ts       # PHI scrubbing (server-side)
│
├── package.json
├── vite.config.ts
├── tsconfig.json                 # TypeScript strict mode
├── wrangler.jsonc                # Cloudflare Workers deployment
└── MIGRATION.md                  # Deployment + secrets guide
```

---

## Quick Start

### Prerequisites

```bash
Node.js 18+ or Bun 1.1+
A Lovable Cloud account (manages Supabase automatically)
```

### 1. Clone & Install

```bash
git clone https://github.com/Avvv19/pharmatrack-web.git
cd pharmatrack-web
bun install
```

### 2. Environment Setup

```bash
cp .env.example .env

# Key variables:
# SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY  ← auto-injected by Lovable
# SENTRY_DSN                              ← from Sentry project (publishable)
# POSTHOG_KEY + POSTHOG_HOST             ← from PostHog project
# MAPBOX_TOKEN                            ← pk.* scoped origin token
```

All secrets (API keys, service role keys) are managed via **Lovable Project Settings → Secrets**. See [`MIGRATION.md`](./MIGRATION.md) for the complete list.

### 3. Start Development

```bash
bun run dev
# App:  http://localhost:3000
```

Database, Auth, and Edge Functions are managed by Lovable Cloud — no local Supabase instance needed for development.

---

## API Reference

### Public Routes

| Route | Description |
|-------|-------------|
| `GET /` | Landing page |
| `GET /search?q=metformin` | Drug search with real-time price results |
| `GET /compare?drug=metformin&zip=10001` | Multi-pharmacy price comparison |
| `GET /drug/:id` | Drug detail page with trust score + AI explanation |
| `GET /formulary` | Insurance formulary lookup |
| `GET /pricing` | Consumer + enterprise subscription tiers |
| `GET /api` | Enterprise API documentation |
| `GET /hipaa` | HIPAA compliance statement |

### Authenticated Routes

| Route | Role Required | Description |
|-------|--------------|-------------|
| `GET /dashboard` | User | Personal dashboard + saved drugs + price alerts |
| `GET /settings` | User | Account settings + notification preferences |
| `GET /pharmacy` | pharmacy_partner | Pharmacy B2B analytics portal |
| `GET /enterprise` | enterprise_user | Enterprise API portal + usage stats |
| `GET /admin` | system_admin | Admin console + user management |
| `GET /admin/diagnostics` | system_admin | 25-check build verification suite |

### Edge Function Endpoints

| Endpoint | Auth | Description |
|----------|------|-------------|
| `POST /functions/v1/explain-price-difference` | JWT | AI price explanation with RAG + cache |
| `POST /functions/v1/find-alternatives` | JWT | RxNorm alternatives + AI rationale |
| `POST /functions/v1/ingest-fda-ndc` | Service | Streaming FDA NDC import |
| `POST /functions/v1/enrich-rxnorm` | Service | RxNorm CUI enrichment |
| `POST /functions/v1/seed-rag-kb` | Service | KB embedding generation |
| `POST /functions/v1/system-diagnostics` | Service/Admin | 25-check system health report |
| `POST /functions/v1/dispatch-emails` | Service | Resend email dispatcher |

---

## Database Schema

### Core Tables (Public Read, RLS-Protected Writes)

| Table | Description |
|-------|-------------|
| `drugs` | Drug catalog — NDC, RxNorm CUI, name, manufacturer, form |
| `pharmacies` | Pharmacy registry — chain, location, NPI |
| `prices` | Price records — drug + pharmacy + confidence score + timestamp |
| `price_snapshots` | Historical pricing for trend charts |
| `price_anomalies` | Data quality flags from anomaly detection |

### User Tables (`auth.uid()` RLS on all operations)

| Table | Description |
|-------|-------------|
| `profiles` | Extended user profile |
| `user_roles` | RBAC roles: `user`, `pharmacy_partner`, `enterprise_user`, `system_admin` |
| `organizations` | Pharmacy / enterprise org records |
| `alerts` | Per-user price alert subscriptions |
| `saved_drugs` | User drug watchlist |
| `consent_records` | Granular HIPAA consent tracking |
| `rate_limits` | Sliding-window IP/user throttle counters |
| `suspicious_activity` | Flagged auth and abuse events |

### Custom Schemas

| Schema | Table | Description |
|--------|-------|-------------|
| `governance` | `audit_log` | Append-only, SHA-256 hash-chained audit trail |
| `observability` | `rag_documents` | vector(768) HNSW-indexed knowledge base |
| `observability` | `ai_explanations` | Cached AI explanation responses |
| `observability` | `find_alternatives_cache` | Cached drug alternatives lookups |

---

## AI Intelligence Layer

AI handles explanation and insights only. Deterministic pricing logic is the source of truth.

```
Layer 1: Deterministic Core (TRUTH ENGINE)
→ pricing queries, comparison logic, trust scoring

Layer 2: AI Interpretation (Lovable AI Gateway)
→ Gemini 2.5 Flash explains WHY prices differ
→ RAG over internal_kb for grounded responses
→ Cache-first: stored in observability.ai_explanations

Layer 3: Safety Gate
→ Medical disclaimer appended to every AI response
→ PHI scrubbed before any AI call
→ No patient-identifiable data reaches the LLM
```

### AI Pipeline (explain-price-difference)

```
User Request
    │
    ▼
PHI Scrub (scrubPhi)
    │
    ▼
Cache Check (get_ai_explanation_cache RPC)
    │ HIT                    MISS
    ▼                         ▼
Return Cached         RAG Retrieval
Response              (observability.rag_documents)
                           │
                           ▼
                    Gemini 2.5 Flash
                    (Lovable AI Gateway)
                           │
                           ▼
                    Insert Cache
                    (insert_ai_explanation RPC)
                           │
                           ▼
                    Response + Medical Disclaimer
```

**RAG Knowledge Base:** `google/text-embedding-004` (768-dim), HNSW index via pgvector. Topics cover PBM economics, spread pricing, rebate mechanics, formulary tiers, and generic substitution. Seeded via `supabase/functions/seed-rag-kb/`.

---

## Compliance & Security

### HIPAA Architecture

| Control | Implementation |
|---------|---------------|
| ✅ PHI Scrubbing | `scrubPhi` covers email, phone, SSN, credit card, MRN, DOB, address |
| ✅ Consent Management | Granular per-user consent in `consent_records` |
| ✅ Immutable Audit Log | SHA-256 hash-chained `governance.audit_log` |
| ✅ Data Minimization | No PII stored in observability or AI caches |
| ✅ Breach Detection | `suspicious_activity` table + Sentry alerts |
| ✅ HIPAA Statement | Published at `/hipaa` |
| ✅ Zero Trust RLS | Every table gated by `auth.uid()` or `has_role()` |

### Row-Level Security

```sql
-- User data: scoped to authenticated user
auth.uid() = user_id  →  SELECT / INSERT / UPDATE / DELETE

-- Catalog data: public read, no client writes
drugs, pharmacies, prices  →  SELECT (anon)

-- Admin tables: role-gated
has_role(auth.uid(), 'system_admin')  →  SELECT / INSERT

-- Contact forms: anonymous submit, admin read
contact_sales  →  INSERT (anon) | SELECT (system_admin)
```

**Security layers:** JWT + RBAC, AES-256 at rest (Supabase), TLS 1.3 in transit, sliding-window rate limiting, abuse detection via `suspicious_activity`, secrets management via Lovable Vault.

---

## Tech Stack

### Frontend

| Technology | Version | Purpose |
|-----------|---------|---------|
| React | 19 | UI library |
| TanStack Start | v1 | Full-stack SSR framework |
| TanStack Router | v1 | Type-safe file-based routing |
| TanStack Query | v5 | Server state management |
| Vite | 7 | Build tool + dev server |
| TypeScript | 5.8 | Type safety (strict mode) |
| Tailwind CSS | v4 | Utility-first styling |
| shadcn/ui + Radix UI | latest | Accessible component library |
| Recharts | 2 | Price trend charts |
| Sentry | 10 | Frontend error tracking (PHI-safe) |
| PostHog | latest | Product analytics (PHI-safe) |

### Backend & Data

| Technology | Purpose |
|-----------|---------|
| Supabase (PostgreSQL 15) | Primary relational database |
| Supabase Auth | JWT authentication + RBAC |
| Supabase Edge Functions | Deno-based serverless compute |
| pgvector (HNSW) | Vector search for RAG knowledge base |

### AI & Intelligence

| Technology | Purpose |
|-----------|---------|
| Lovable AI Gateway | Managed LLM proxy |
| Gemini 2.5 Flash | Price explanation generation |
| google/text-embedding-004 | RAG document embeddings (768-dim) |

### Infrastructure

| Technology | Purpose |
|-----------|---------|
| Lovable Cloud | Managed hosting + CI/CD + secrets |
| Cloudflare Workers | Edge deployment (`wrangler.jsonc`) |
| Bun | Fast JS runtime + package manager |

---

## Build Verification

PharmaTrack Web ships a **25-check build verification suite** at `/admin/diagnostics` (requires `system_admin` role).

Checks cover: data layer table access and RLS policies, hash-chain integrity on `governance.audit_log`, AI pipeline (RAG document count, explanation cache), observability (Sentry, PostHog, Axiom), rate limiting, schema completeness (tables, functions, indexes), and all 7 Edge Functions.

```bash
# Run via curl (service role)
curl -X POST "$SUPABASE_URL/functions/v1/system-diagnostics" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"
# Returns JSON report of all 25 checks
```

---

## Contributing

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m 'feat: add your feature'`
4. Push to the branch: `git push origin feature/your-feature`
5. Open a Pull Request

All PRs require TypeScript strict-mode passing (`bun run build`), ESLint + Prettier checks (`bun run lint`), PHI scrubbing for any new observability code, and no hardcoded secrets or API keys.

---

## License

MIT License — Copyright © 2026
