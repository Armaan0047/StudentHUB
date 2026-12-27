# StudentHub — PIET Jaipur

Official academic workflow portal for **Poornima Institute of Engineering & Technology (PIET), Jaipur** (B.Tech 2nd Year — CS & CS(R), configurable for future semesters and years).

## Core Capabilities

- **Institutional `@poornima.org` Access Only**: Enforced at four layers — Google OAuth `hd=poornima.org`, Next.js OAuth callback, Next.js middleware, and PostgreSQL `auth.users` triggers + RLS helpers.
- **Role-Scoped Portals**:
  - **Student (`/student`)**: Section-scoped assignments & lab experiments (`Section A — CS`, `Section B — CS`, `Section C — CS`, `Section D — CS(R)`), personal completion checklist (`student_task_progress`), read-only faculty-verified marks/remarks (`submissions`), and private attachment viewer.
  - **Faculty (`/teacher`)**: Multi-section assignment & lab creation/publishing, private PDF/photo upload & deletion, individual & bulk submission verification, completion analytics, and formula-safe RFC 4180 CSV export of verified marks.
  - **Admin (`/admin`)**: Semesters, sections, and subjects CRUD, user role/section provisioning with anti-self-lockout protection, `teacher_subject_sections` mapping management, and institution-wide completion analytics.
- **Private Storage & Installable PWA**:
  - Private Supabase Storage bucket (`academic-materials`, `public = false`) served exclusively via 60-second signed URLs with `Cache-Control: no-store, private` and zero raw storage path exposure.
  - Auditable Service Worker (`public/sw.js`) with strict static-only allowlist caching and zero caching of authenticated routes, APIs, auth flows, or Supabase URLs.

## Tech Stack

- **Frontend & Server Layer**: Next.js 15 (App Router), React 19, strict TypeScript, Tailwind CSS v4
- **Database, Auth & Private Storage**: Supabase (PostgreSQL + Row Level Security + Google OAuth + Private Storage)
- **Testing**: Vitest + React Testing Library + jsdom / Node environments
- **Deployment Target**: Vercel

## Local Development Setup

1. **Install dependencies**:
   ```bash
   npm ci
   ```
2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` from your development Supabase project.
3. **Apply database migrations** (and optional synthetic dev seed):
   - Apply `supabase/migrations/20260101000001_initial_schema.sql`
   - Apply `supabase/migrations/20260101000002_rls_and_storage.sql`
   - *(Local/staging dev only — never production)*: optionally apply `supabase/seed.sql`
4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000). Without Supabase credentials configured, public routes (`/`, `/login`, `/offline`) still render cleanly with a helpful configuration notice.

## Verification Commands

```bash
npm run lint       # ESLint checks
npm run typecheck  # Strict TypeScript check (tsc --noEmit)
npm test           # Full Vitest suite (unit, component, API, middleware, and security invariants)
npm run build      # Production Next.js build
npm run start      # Run production server locally
```

## Documentation

- [`CONTEXT.md`](./CONTEXT.md) — Single source of truth for architecture, PostgreSQL schema, RLS & PWA security invariants, technical decisions, and verification results across all 6 stages.
- [`DEPLOYMENT.md`](./DEPLOYMENT.md) — Step-by-step production deployment guide (Supabase, Google OAuth `@poornima.org`, safe first-admin bootstrap, Vercel env vars, post-deployment verification checklist, and operational runbook).
