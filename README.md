<div align="center">

# 💊 PharmaTrack Web

### Healthcare Pricing Intelligence Platform

![License](https://img.shields.io/badge/License-MIT-blue.svg)
![HIPAA](https://img.shields.io/badge/HIPAA-Compliant-green.svg)
![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg?logo=typescript)
![TanStack](https://img.shields.io/badge/TanStack_Start-v1-FF4154.svg)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_Auth-3ECF8E.svg?logo=supabase)
![Vite](https://img.shields.io/badge/Vite-7-646CFF.svg?logo=vite)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4.svg?logo=tailwindcss)
![Status](https://img.shields.io/badge/Status-MVP_Active-brightgreen.svg)

**Real-time US pharmaceutical pricing intelligence with deterministic trust scoring, AI-powered explanations, and HIPAA-native compliance — built for consumers, pharmacies, and enterprises.**

> *"Why does the same pill cost $12 at CVS, $87 at Walgreens, and $4 at Costco?"*
> > PharmaTrack Web exists to answer that question — transparently, in real time, for every American.
> >
> > ---
> >
> > [🚀 Quick Start](#-quick-start) • [🏗️ Architecture](#️-architecture) • [📁 Repository Structure](#-repository-structure) • [🔌 API Reference](#-api-reference) • [🔒 Compliance](#-compliance--security) • [🗺️ Roadmap](#️-roadmap)
> >
> > </div>

---

## 🎯 The Problem (Why This Matters)

The United States spends **$600+ billion** annually on prescription drugs. Yet:

- The same drug can vary **10x in price** across pharmacies within 2 miles
- - **72% of Americans** have no reliable tool to compare drug prices
  - - Pharmacy Benefit Managers (PBMs) — a **$500B hidden industry** — manipulate prices through rebates and spread pricing with zero transparency
    - - Every year, Americans overpay by **$80+ billion** due to pricing opacity
     
      - PharmaTrack Web tears down the information asymmetry. It is a full-stack, production-ready web platform delivering pharmaceutical price transparency powered by deterministic intelligence, AI explanations, and enterprise-grade compliance.
     
      - ---

      ## 🏗️ Architecture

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

      ### Architecture Principles

      - **Server-first by default** — All sensitive logic uses TanStack `createServerFn`; Edge Functions handle only long-running ingest, scheduled jobs, and AI-with-cache flows
      - - **Zero Trust Data Access** — Every user-data table is RLS-protected with `auth.uid()`-scoped policies
        - - **Immutable Audit Trail** — Append-only, hash-chained `governance.audit_log` with tamper detection
          - - **Grounded AI** — RAG pipeline over a curated internal knowledge base; all AI output includes a medical disclaimer footer
            - - **PHI-Safe Observability** — Every log payload passes through `scrubPhi` before reaching Sentry, PostHog, or Axiom
             
              - ---

              ## 📁 Repository Structure

              ```
              pharmatrack-web/
              │
              ├── 📁 src/                          # Application source code
              │   ├── 📁 routes/                   # TanStack Router file-based routing
              │   │   ├── __root.tsx               # Root layout (Sentry, PostHog, Auth)
              │   │   ├── index.tsx                # Landing page — hero + feature showcase
              │   │   ├── search.tsx               # Drug search with real-time results
              │   │   ├── compare.tsx              # Side-by-side pharmacy price comparison
              │   │   ├── drug.$id.tsx             # Drug detail page + AI explanation
              │   │   ├── formulary.tsx            # Insurance formulary lookup
              │   │   ├── b2b.tsx                  # Pharmacy B2B lead capture
              │   │   ├── upload-prescription.tsx  # Rx upload + price check
              │   │   ├── auth.tsx                 # Login / Register
              │   │   ├── onboarding.tsx           # New user onboarding flow
              │   │   ├── about.tsx                # About / Mission
              │   │   ├── pricing.tsx              # Subscription pricing tiers
              │   │   ├── api.tsx                  # Enterprise API documentation
              │   │   ├── privacy.tsx              # Privacy policy
              │   │   ├── terms.tsx                # Terms of service
              │   │   ├── security.tsx             # Security overview
              │   │   ├── hipaa.tsx                # HIPAA compliance statement
              │   │   ├── forgot-password.tsx      # Password reset flow
              │   │   ├── reset-password.tsx       # Password reset confirm
              │   │   ├── sitemap[.]xml.ts         # Dynamic XML sitemap
              │   │   │
              │   │   ├── 📁 _authenticated/       # Auth-gated routes
              │   │   │   ├── _authenticated.tsx   # Auth layout + redirect guard
              │   │   │   ├── dashboard.tsx        # User dashboard + saved drugs
              │   │   │   ├── settings.tsx         # Account settings + preferences
              │   │   │   ├── pharmacy.tsx         # Pharmacy partner portal
              │   │   │   ├── enterprise.tsx       # Enterprise API portal
              │   │   │   ├── admin.tsx            # Admin console (system_admin only)
              │   │   │   ├── admin.diagnostics.tsx # 25-check build verification
              │   │   │   └── admin.data-quality.tsx # Data quality dashboard
              │   │   │
              │   │   └── 📁 api/public/ai/        # Server-side AI proxy routes
              │   │       └── explain-price.ts     # Price explanation endpoint
              │   │
              │   ├── 📁 components/               # Reusable React components
              │   │   ├── ui/                      # shadcn/ui base components
              │   │   ├── drug/                    # Drug card, search result, detail
              │   │   ├── pharmacy/                # Pharmacy map, list, comparison
              │   │   ├── pricing/                 # Price chart, trend, confidence badge
              │   │   ├── ai/                      # AI explanation widget + disclaimer
              │   │   ├── auth/                    # Auth forms, OAuth buttons
              │   │   ├── admin/                   # Admin tables, diagnostics panels
              │   │   └── layout/                  # Navbar, footer, sidebar
              │   │
              │   ├── 📁 hooks/                    # Custom React hooks
              │   │   ├── useDrugSearch.ts         # Debounced drug search with TanStack Query
              │   │   ├── usePriceComparison.ts    # Multi-pharmacy price fetch
              │   │   ├── useAlerts.ts             # Price alert subscription management
              │   │   ├── useAIExplanation.ts      # AI explanation with cache-first strategy
              │   │   └── useAuth.ts               # Auth state + session management
              │   │
              │   ├── 📁 lib/                      # Utilities and integrations
              │   │   ├── supabase.ts              # Supabase client (browser + server)
              │   │   ├── scrub-phi.ts             # PHI scrubbing for observability
              │   │   ├── public-env.ts            # Publishable keys (Sentry, PostHog, Mapbox)
              │   │   └── utils.ts                 # cn(), formatPrice(), trustScoreColor()
              │   │
              │   ├── 📁 integrations/             # Third-party integration configs
              │   │   ├── supabase/types.ts        # Auto-generated DB types
              │   │   └── sentry.ts                # Sentry init + PHI-safe config
              │   │
              │   ├── router.tsx                   # TanStack Router instance
              │   ├── server.ts                    # TanStack Start server entry
              │   ├── start.ts                     # Client entry point
              │   └── styles.css                   # Tailwind v4 global styles
              │
              ├── 📁 supabase/                     # Supabase backend
              │   ├── 📁 migrations/               # SQL migration files (lexicographic order)
              │   │   ├── 0001_initial_schema.sql  # Core tables: drugs, pharmacies, prices
              │   │   ├── 0002_auth_scaffold.sql   # profiles, user_roles, organizations
              │   │   ├── 0003_user_features.sql   # alerts, saved_drugs, consent_records
              │   │   ├── 0004_observability.sql   # governance + observability schemas
              │   │   ├── 0005_rls_policies.sql    # Full RLS policy definitions
              │   │   └── ...                      # Additional migrations
              │   │
              │   ├── 📁 functions/                # Supabase Edge Functions (Deno)
              │   │   ├── dispatch-emails/         # Resend dispatcher (90/day sentinel)
              │   │   ├── explain-price-difference/ # AI explanation + RAG + cache
              │   │   ├── find-alternatives/       # RxNorm alternatives + AI rationale
              │   │   ├── ingest-fda-ndc/          # Streaming FDA NDC import (resumable)
              │   │   ├── enrich-rxnorm/           # RxNorm CUI enrichment (20 req/s)
              │   │   ├── seed-rag-kb/             # One-shot KB embedding generation
              │   │   ├── system-diagnostics/      # 25-check build verification
              │   │   └── _shared/                 # Shared Deno modules
              │   │       ├── axiomLogger.ts       # Batched Axiom log shipping
              │   │       ├── scrubPhi.ts          # PHI scrubbing (server-side)
              │   │       └── cors.ts              # CORS headers helper
              │   │
              │   └── config.toml                  # Supabase project config
              │
              ├── 📁 public/                       # Static assets
              ├── 📁 .lovable/                     # Lovable Cloud config
              ├── package.json                     # Dependencies + scripts
              ├── vite.config.ts                   # Vite + TanStack + Cloudflare config
              ├── tsconfig.json                    # TypeScript config (strict mode)
              ├── components.json                  # shadcn/ui registry config
              ├── wrangler.jsonc                   # Cloudflare Workers deployment config
              ├── MIGRATION.md                     # Full deployment + secrets guide
              └── README.md                        # This file
              ```

              ---

              ## 🚀 Quick Start

              ### Prerequisites

              ```bash
              # Required
              - Node.js 18+ or Bun 1.1+
              - A Lovable Cloud account (manages Supabase automatically)
              ```

              ### 1. Clone & Install

              ```bash
              git clone https://github.com/Avvv19/pharmatrack-web.git
              cd pharmatrack-web
              bun install
              ```

              ### 2. Environment Setup

              ```bash
              # Copy the example environment file
              cp .env.example .env

              # Key variables to configure:
              # SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY  ← auto-injected by Lovable
              # SENTRY_DSN                              ← from Sentry project (publishable)
              # POSTHOG_KEY + POSTHOG_HOST             ← from PostHog project
              # MAPBOX_TOKEN                            ← pk.* scoped origin token
              ```

              > 💡 All secrets (API keys, service role keys) are managed via **Lovable Project Settings → Secrets**. See [`MIGRATION.md`](./MIGRATION.md) for the complete secrets list.
              >
              > ### 3. Start Development
              >
              > ```bash
              > bun run dev
              > # App:  http://localhost:3000
              > ```
              >
              > ### 4. Build for Production
              >
              > ```bash
              > bun run build
              > bun run preview
              > ```
              >
              > > **Database / Auth / Edge Functions** are managed by Lovable Cloud — no local Supabase instance needed for development.
              > >
              > > ---
              > >
              > > ## 🔌 API Reference
              > >
              > > ### Public Routes
              > >
              > > | Route | Description |
              > > |-------|-------------|
              > > | `GET /` | Landing page — hero, features, testimonials |
              > > | `GET /search?q=metformin` | Drug search with real-time price results |
              > > | `GET /compare?drug=metformin&zip=10001` | Multi-pharmacy price comparison |
              > > | `GET /drug/:id` | Drug detail page with trust score + AI explanation |
              > > | `GET /formulary` | Insurance formulary lookup tool |
              > > | `GET /b2b` | Pharmacy B2B partnership inquiry |
              > > | `GET /pricing` | Consumer + enterprise subscription tiers |
              > > | `GET /api` | Enterprise API documentation |
              > > | `GET /hipaa` | HIPAA compliance statement |
              > > | `GET /sitemap.xml` | Dynamic XML sitemap |
              > >
              > > ### Authenticated Routes
              > >
              > > | Route | Role Required | Description |
              > > |-------|--------------|-------------|
              > > | `GET /dashboard` | User | Personal dashboard + saved drugs + price alerts |
              > > | `GET /settings` | User | Account settings + notification preferences |
              > > | `GET /pharmacy` | pharmacy_partner | Pharmacy B2B analytics portal |
              > > | `GET /enterprise` | enterprise_user | Enterprise API portal + usage stats |
              > > | `GET /admin` | system_admin | Admin console + user management |
              > > | `GET /admin/diagnostics` | system_admin | 25-check build verification suite |
              > > | `GET /admin/data-quality` | system_admin | Price data quality dashboard |
              > >
              > > ### Edge Function Endpoints
              > >
              > > | Endpoint | Auth | Description |
              > > |----------|------|-------------|
              > > | `POST /functions/v1/explain-price-difference` | JWT | AI price explanation with RAG + cache |
              > > | `POST /functions/v1/find-alternatives` | JWT | RxNorm alternatives + AI rationale |
              > > | `POST /functions/v1/ingest-fda-ndc` | Service | Streaming FDA NDC import |
              > > | `POST /functions/v1/enrich-rxnorm` | Service | RxNorm CUI enrichment |
              > > | `POST /functions/v1/seed-rag-kb` | Service | KB embedding generation |
              > > | `POST /functions/v1/system-diagnostics` | Service/Admin | 25-check system health report |
              > > | `POST /functions/v1/dispatch-emails` | Service | Resend email dispatcher |
              > >
              > > ---
              > >
              > > ## 🗄️ Database Schema
              > >
              > > ### Core Tables (Public Read, RLS-Protected Writes)
              > >
              > > | Table | Description |
              > > |-------|-------------|
              > > | `drugs` | Drug catalog — NDC, RxNorm CUI, name, manufacturer, form |
              > > | `pharmacies` | Pharmacy registry — chain, location, NPI |
              > > | `prices` | Price records — drug + pharmacy + confidence score + timestamp |
              > > | `price_snapshots` | Historical pricing for trend charts |
              > > | `price_anomalies` | Data quality flags from anomaly detection |
              > >
              > > ### User Tables (auth.uid() RLS on all operations)
              > >
              > > | Table | Description |
              > > |-------|-------------|
              > > | `profiles` | Extended user profile |
              > > | `user_roles` | RBAC roles: `user`, `pharmacy_partner`, `enterprise_user`, `system_admin` |
              > > | `organizations` | Pharmacy / enterprise org records |
              > > | `alerts` | Per-user price alert subscriptions |
              > > | `saved_drugs` | User drug watchlist |
              > > | `consent_records` | Granular HIPAA consent tracking |
              > > | `email_outbox` | Resend dispatch queue |
              > > | `rate_limits` | Sliding-window IP/user throttle counters |
              > > | `suspicious_activity` | Flagged auth and abuse events |
              > > | `system_config` | Runtime kill switches |
              > > | `contact_sales` | B2B inquiry inbox (public INSERT, admin SELECT only) |
              > >
              > > ### Custom Schemas
              > >
              > > | Schema | Table | Description |
              > > |--------|-------|-------------|
              > > | `governance` | `audit_log` | Append-only, SHA-256 hash-chained audit trail |
              > > | `observability` | `rag_documents` | vector(768) HNSW-indexed knowledge base |
              > > | `observability` | `ai_explanations` | Cached AI explanation responses |
              > > | `observability` | `find_alternatives_cache` | Cached drug alternatives lookups |
              > >
              > > ---
              > >
              > > ## 🤖 AI Intelligence Layer
              > >
              > > ### Design Philosophy
              > >
              > > > AI = **Explanation + Insights ONLY.** Deterministic pricing logic is the source of truth.
              > > >
              > > > ```
              > > > Layer 1: Deterministic Core (TRUTH ENGINE)
              > > > → pricing queries, comparison logic, trust scoring
              > > >
              > > > Layer 2: AI Interpretation (Lovable AI Gateway)
              > > > → Gemini 2.5 Flash explains WHY prices differ
              > > > → RAG over internal_kb for grounded responses
              > > > → Cache-first: stored in observability.ai_explanations
              > > >
              > > > Layer 3: Safety Gate
              > > > → Medical disclaimer appended to every AI response
              > > > → PHI scrubbed before any AI call
              > > > → No patient-identifiable data reaches the LLM
              > > > ```
              > > >
              > > > ### AI Pipeline (explain-price-difference)
              > > >
              > > > ```
              > > > User Request
              > > >     │
              > > >     ▼
              > > > PHI Scrub (scrubPhi)
              > > >     │
              > > >     ▼
              > > > Cache Check (get_ai_explanation_cache RPC)
              > > >     │ HIT                    MISS
              > > >     ▼                         ▼
              > > > Return Cached         RAG Retrieval
              > > > Response              (observability.rag_documents)
              > > >                            │
              > > >                            ▼
              > > >                     Gemini 2.5 Flash
              > > >                     (Lovable AI Gateway)
              > > >                            │
              > > >                            ▼
              > > >                     Insert Cache
              > > >                     (insert_ai_explanation RPC)
              > > >                            │
              > > >                            ▼
              > > >                     Response + Medical Disclaimer
              > > > ```
              > > >
              > > > ### RAG Knowledge Base
              > > >
              > > > - Embeddings: `google/text-embedding-004` (768-dim)
              > > > - - Index: HNSW (pgvector) in `observability.rag_documents`
              > > >   - - Topics: PBM economics, spread pricing, rebate mechanics, formulary tiers, generic substitution
              > > >     - - Seeding: `supabase/functions/seed-rag-kb/`
              > > >      
              > > >       - ---
              > > >
              > > > ## 🔒 Compliance & Security
              > > >
              > > > ### HIPAA Architecture
              > > >
              > > > ```
              > > > User Input
              > > >     │
              > > >     ▼
              > > > PHI Detection (src/lib/scrub-phi.ts)
              > > >     │
              > > >     ▼
              > > > Anonymization → Processing → Response
              > > >     │
              > > >     ▼
              > > > Consent Check → Audit Log → Encrypted Storage
              > > > ```
              > > >
              > > > | Control | Implementation |
              > > > |---------|---------------|
              > > > | ✅ PHI Scrubbing | `scrubPhi` covers email, phone, SSN, credit card, MRN, DOB, address |
              > > > | ✅ Consent Management | Granular per-user consent in `consent_records` |
              > > > | ✅ Immutable Audit Log | SHA-256 hash-chained `governance.audit_log` |
              > > > | ✅ Data Minimization | No PII stored in observability or AI caches |
              > > > | ✅ Breach Detection | `suspicious_activity` table + Sentry alerts |
              > > > | ✅ HIPAA Statement | Published at `/hipaa` |
              > > > | ✅ Zero Trust RLS | Every table gated by `auth.uid()` or `has_role()` |
              > > >
              > > > ### Row-Level Security Posture
              > > >
              > > > ```sql
              > > > -- User data: scoped to authenticated user
              > > > auth.uid() = user_id  →  SELECT / INSERT / UPDATE / DELETE
              > > >
              > > > -- Catalog data: public read, no client writes
              > > > drugs, pharmacies, prices  →  SELECT (anon)
              > > >
              > > > -- Admin tables: role-gated
              > > > has_role(auth.uid(), 'system_admin')  →  SELECT / INSERT
              > > >
              > > > -- Contact forms: anonymous submit, admin read
              > > > contact_sales  →  INSERT (anon) | SELECT (system_admin)
              > > > ```
              > > >
              > > > ### Security Layers
              > > >
              > > > - **JWT + RBAC** — Identity and access control
              > > > - - **AES-256 at rest** — Supabase encrypted storage
              > > >   - - **TLS 1.3 in transit** — All connections encrypted
              > > >     - - **Rate Limiting** — Sliding-window counters in `rate_limits`
              > > >       - - **Abuse Detection** — Flagged events in `suspicious_activity`
              > > >         - - **Secrets Management** — Lovable Vault (no hardcoded keys)
              > > >          
              > > >           - ---
              > > >
              > > > ## 🛠️ Tech Stack
              > > >
              > > > ### Frontend
              > > >
              > > > | Technology | Version | Purpose |
              > > > |-----------|---------|---------|
              > > > | React | 19 | UI library |
              > > > | TanStack Start | v1 | Full-stack SSR framework |
              > > > | TanStack Router | v1 | Type-safe file-based routing |
              > > > | TanStack Query | v5 | Server state management |
              > > > | Vite | 7 | Build tool + dev server |
              > > > | TypeScript | 5.8 | Type safety (strict mode) |
              > > > | Tailwind CSS | v4 | Utility-first styling |
              > > > | shadcn/ui + Radix UI | latest | Accessible component library |
              > > > | Framer Motion | 12 | Animations and transitions |
              > > > | Recharts | 2 | Price trend charts |
              > > > | React Hook Form + Zod | latest | Form validation |
              > > > | Lucide React | latest | Icon system |
              > > > | Sentry | 10 | Frontend error tracking (PHI-safe) |
              > > > | PostHog | latest | Product analytics (PHI-safe) |
              > > >
              > > > ### Backend & Data
              > > >
              > > > | Technology | Purpose |
              > > > |-----------|---------|
              > > > | Supabase (PostgreSQL 15) | Primary relational database |
              > > > | Supabase Auth | JWT authentication + RBAC |
              > > > | Supabase Edge Functions | Deno-based serverless compute |
              > > > | pgvector (HNSW) | Vector search for RAG knowledge base |
              > > > | PostgREST | Auto-generated REST API from schema |
              > > >
              > > > ### AI & Intelligence
              > > >
              > > > | Technology | Purpose |
              > > > |-----------|---------|
              > > > | Lovable AI Gateway | Managed LLM proxy |
              > > > | Gemini 2.5 Flash | Price explanation generation |
              > > > | google/text-embedding-004 | RAG document embeddings (768-dim) |
              > > >
              > > > ### Observability
              > > >
              > > > | Technology | Purpose |
              > > > |-----------|---------|
              > > > | Sentry | Error tracking — frontend + edge (PHI-scrubbed) |
              > > > | PostHog | Product analytics — autocapture disabled (PHI-scrubbed) |
              > > > | Axiom | Edge function log shipping (batched, PHI-scrubbed) |
              > > >
              > > > ### Infrastructure
              > > >
              > > > | Technology | Purpose |
              > > > |-----------|---------|
              > > > | Lovable Cloud | Managed hosting + CI/CD + secrets |
              > > > | Cloudflare Workers | Edge deployment (`wrangler.jsonc`) |
              > > > | Bun | Fast JS runtime + package manager |
              > > >
              > > > ---
              > > >
              > > > ## 🔬 Build Verification
              > > >
              > > > PharmaTrack Web ships a **25-check build verification suite** at `/admin/diagnostics` (requires `system_admin` role).
              > > >
              > > > Checks cover:
              > > >
              > > > - **Data Layer** — Table access, RLS policies, seed data presence
              > > > - - **Integrity** — Hash-chain verification on `governance.audit_log`
              > > >   - - **AI Pipeline** — RAG document count, explanation cache function, alternatives cache
              > > >     - - **Observability** — Sentry DSN reachability, PostHog key validity, Axiom token
              > > >       - - **Rate Limiting** — `check_rate_limit` function availability
              > > >         - - **Schema** — All expected tables, functions, and indexes present
              > > >           - - **Edge Functions** — All 7 functions deployed and reachable
              > > >            
              > > >             - ```bash
              > > >               # Run via curl (service role)
              > > >               curl -X POST "$SUPABASE_URL/functions/v1/system-diagnostics" \
              > > >                 -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY"
              > > >               # Returns JSON report of all 25 checks
              > > >               ```
              > > >
              > > > ---
              > > >
              > > > ## 🗺️ Roadmap
              > > >
              > > > ### Phase 1 — MVP ✅ Active
              > > > - [x] Drug search with real-time price results
              > > > - [ ] - [x] Multi-pharmacy price comparison
              > > > - [ ] - [x] Drug detail pages with trust score
              > > > - [ ] - [x] User auth, profiles, and RBAC
              > > > - [ ] - [x] AI price explanation with RAG (Gemini 2.5 Flash)
              > > > - [ ] - [x] Price alert subscriptions
              > > > - [ ] - [x] HIPAA-compliant audit logging
              > > > - [ ] - [x] PHI scrubbing across all observability pipelines
              > > > - [ ] - [x] FDA NDC data ingestion pipeline
              > > > - [ ] - [x] Pharmacy B2B portal
              > > > - [ ] - [x] 25-check build verification suite
              > > >
              > > > - [ ] ### Phase 2 — Intelligence (In Progress)
              > > > - [ ] - [ ] ML price prediction (XGBoost)
              > > > - [ ] - [ ] Anomaly detection on pricing data
              > > > - [ ] - [ ] Price trend charts with Prophet forecasting
              > > > - [ ] - [ ] Enterprise API + developer portal (full)
              > > > - [ ] - [ ] Insurance formulary integration
              > > > - [ ] - [ ] RxNorm enrichment for all catalog drugs
              > > >
              > > > - [ ] ### Phase 3 — Scale
              > > > - [ ] - [ ] 50-state coverage (50K+ drugs)
              > > > - [ ] - [ ] Real-time pharmacy feed integrations
              > > > - [ ] - [ ] Power BI + Tableau executive dashboards
              > > > - [ ] - [ ] SOC 2 Type II preparation
              > > > - [ ] - [ ] Hospital system partnerships
              > > > - [ ] - [ ] Series A fundraising
              > > >
              > > > - [ ] ---
              > > >
              > > > - [ ] ## 💼 Business Model
              > > >
              > > > - [ ] | Tier | Audience | Price | Features |
              > > > - [ ] |------|---------|-------|---------|
              > > > - [ ] | **Free** | Consumers | $0/mo | Search, compare, basic alerts |
              > > > - [ ] | **Premium** | Power Users | $9.99/mo | AI explanations, unlimited alerts, trend charts |
              > > > - [ ] | **Pharmacy SaaS** | Pharmacies | $299–999/mo | B2B portal, competitor intelligence, analytics |
              > > > - [ ] | **Enterprise API** | Insurers / Hospitals | $5K–50K/mo | API access, SLA, dedicated support |
              > > > - [ ] | **Data Intelligence** | Research / Policy | $2,500/report | Custom market intelligence reports |
              > > >
              > > > - [ ] ---
              > > >
              > > > - [ ] ## 🤝 Contributing
              > > >
              > > > - [ ] 1. Fork the repository
              > > > - [ ] 2. Create your feature branch: `git checkout -b feature/your-feature`
              > > > - [ ] 3. Commit your changes: `git commit -m 'feat: add amazing feature'`
              > > > - [ ] 4. Push to the branch: `git push origin feature/your-feature`
              > > > - [ ] 5. Open a Pull Request with a detailed description
              > > >
              > > > - [ ] All PRs require:
              > > > - [ ] - TypeScript strict-mode passing (`bun run build`)
              > > > - [ ] - ESLint + Prettier checks passing (`bun run lint`)
              > > > - [ ] - PHI scrubbing for any new observability code
              > > > - [ ] - No hardcoded secrets or API keys
              > > >
              > > > - [ ] ---
              > > >
              > > > - [ ] ## 📄 License
              > > >
              > > > - [ ] MIT License — Copyright © 2026 Venkata Vivek Varma Alluru / PharmaTrack
              > > >
              > > > - [ ] ---
              > > >
              > > > - [ ] <div align="center">

              Built by **Venkata Vivek Varma Alluru** | Healthcare × AI × Transparency

              *"The same intelligence that sent humans to the moon should be able to tell you the cheapest pharmacy near you."*

              ⭐ **Star this repo if you believe drug price transparency is a human right** ⭐

              </div>
