# StudentHub — PIET Jaipur (`CONTEXT.md`)

> **Single Source of Truth** for architecture, schema, security invariants, development stage, test results, and handoff notes.

---

## 1. Current Development Stage

- **Current Stage**: **Phase 1 & Phase 2 Complete — Ready for Phase 3 (Supabase Backend Provisioning & OAuth)**
- **Active Branch**: `main` (consolidated from `stitch/stage-6-production-hardening-audit-docs-jm0-7c60dec7-be53-4bd9-afa8-3c09741d53fe`, which linearly includes all 6 stages)
- **Pending Work**: Phase 3 (dedicated Supabase project + migrations + `@poornima.org` Google OAuth + first-admin bootstrap), Phase 4 (live DB E2E verification), Phase 5 (Vercel staging deployment & sign-off before public launch).

---

## 2. Complete Product Scope

**StudentHub** is the official academic workflow portal for **Poornima Institute of Engineering & Technology (PIET), Jaipur** (initially configured for **B.Tech 2nd Year — Computer Science & Engineering**, configurable for future semesters and years).

### Institutional Academic Scope
- **Allowed Email Domain**: `@poornima.org` exclusively (enforced at 4 layers: Google OAuth `hd=poornima.org` hint, Next.js `/auth/callback`, Next.js `src/middleware.ts`, and PostgreSQL `auth.users` trigger + `profiles` CHECK + RLS helpers).
- **Configured B.Tech 2nd Year Sections (Exactly 4 Sections)**:
  1. `Section A — CS`
  2. `Section B — CS`
  3. `Section C — CS`
  4. `Section D — CS(R)`
- **User Roles**:
  - `student`: Views published assignments, lab experiments, and private attachments for their own section; manages their own personal completion checklist (`student_task_progress`); views read-only faculty-verified submission status, marks, and remarks (`submissions`).
  - `teacher`: Creates/manages assignments, lab experiments, and private attachments ONLY for their mapped `(subject_id, section_id)` pairs in `teacher_subject_sections`; verifies student submissions individually or in bulk, assigns marks, writes faculty remarks, and exports formula-safe verified marks CSVs.
  - `admin`: Manages semesters, sections, subjects, user roles/section assignments (with anti-self-lockout protection), and `teacher_subject_sections` mappings across the institution, with institution-wide completion & verification analytics.

---

## 3. Architecture & Database Structure

### Application Stack
- **Framework**: Next.js 15 (App Router) + React 19 + strict TypeScript (`noUncheckedIndexedAccess`, `noImplicitOverride`, `strict`)
- **Styling**: Tailwind CSS v4 with custom PIET Jaipur academic design tokens (`src/app/globals.css`)
- **Backend / Auth / Storage**: Supabase (PostgreSQL + Row Level Security + Google OAuth + Private Storage)
- **Testing**: Vitest + React Testing Library + jsdom / Node environments
- **Deployment Target**: Vercel (see [`DEPLOYMENT.md`](./DEPLOYMENT.md))

### Key Application Paths
- **Auth & Shell (Stage 1, Hardened in Stage 6)**:
  - `src/app/page.tsx` — Branded PIET StudentHub landing & institutional sign-in entry
  - `src/app/login/page.tsx` — Institutional Google OAuth sign-in with domain/config error handling
  - `src/app/unauthorized/page.tsx` — Role-mismatch access restriction screen (validates `expected` role query param against `isAppRole` and `home` against role home paths)
  - `src/app/student/`, `src/app/teacher/`, `src/app/admin/` — Role-scoped layout shells protected by middleware and server-side `requireRoleContext()`
  - `src/app/auth/callback/route.ts` — OAuth PKCE code exchange + strict server-side `@poornima.org` check + hardened `getSafeNextPath()` open-redirect guard + `Cache-Control: no-store, private`
  - `src/app/auth/sign-out/route.ts` — POST sign-out handler with `Cache-Control: no-store, private`
  - `src/middleware.ts` — Session refresh, `@poornima.org` domain guard, strict role-scoped route protection, and `Cache-Control: no-store, private` on redirects and protected portal responses
  - `src/lib/supabase/` — `browser.ts`, `server.ts`, `admin.ts` (`import 'server-only'`), `env.ts`, `database.types.ts`
  - `src/lib/auth/` — `domain.ts`, `roles.ts`, `session.ts`
  - `src/components/ui/` — `Button`, `Card`, `Badge`, `LoadingState`, `Skeleton`, `EmptyState`, `ErrorState`, `SuccessState`
  - `src/components/layout/role-shell.tsx` — Mobile-first responsive shell (sticky top header, desktop sidebar, mobile bottom nav, skip-to-content link, `aria-current="page"`, >= 44px touch targets)
- **Student Portal Core & Private Attachments (Stage 2)**:
  - `src/lib/queries/student-helpers.ts` — Isomorphic pure helpers for deadline categorization, completion summaries, input validation, and safe attachment transformers (stripping raw `storage_path` and `storage_bucket`)
  - `src/lib/queries/student.ts` — Server-only RLS-enforced data access layer via `createSupabaseServerClient()`
  - `src/app/api/attachments/[id]/signed-url/route.ts` — Authenticated `@poornima.org` Route Handler enforcing RLS on `attachments` and `storage.objects`, returning 60-second signed URLs with `Cache-Control: no-store, private`
  - `src/app/student/actions.ts` — Validated Server Action (`updateStudentTaskProgress`) mutating ONLY `student_task_progress` (never `submissions`)
  - `src/app/student/` (`page.tsx`, `assignments/page.tsx`, `labs/page.tsx`, `submissions/page.tsx`, `loading.tsx`, `error.tsx`)
  - `src/components/attachments/attachment-viewer.tsx` & `src/components/student/*`
- **Faculty / Teacher Portal Core (Stage 3)**:
  - `src/lib/queries/teacher-helpers.ts` & `src/lib/queries/teacher.ts` — RLS-enforced faculty workspace queries, validation, storage path builder (`sections/<section_id>/subjects/<subject_id>/<kind>/<item_id>/<uuid>-<sanitized_name>`), marks bounds checks, and completion analytics
  - `src/app/api/teacher/attachments/route.ts` & `src/app/api/teacher/attachments/[id]/route.ts` — Authenticated `@poornima.org` faculty/admin private upload (`POST`) and delete (`DELETE`) Route Handlers with `Cache-Control: no-store, private`
  - `src/app/teacher/actions.ts` — Validated Server Actions for assignments, lab experiments, and individual/bulk submission verification
  - `src/app/teacher/` (`page.tsx`, `assignments/page.tsx`, `labs/page.tsx`, `submissions/page.tsx`, `loading.tsx`, `error.tsx`) & `src/components/teacher/*`
- **Admin Portal Core (Stage 4)**:
  - `src/lib/queries/admin-helpers.ts` & `src/lib/queries/admin.ts` — Validation with anti-self-lockout protection, bulk student section assignment, same-semester mapping checks, unmapped gap detection, and institutional analytics
  - `src/app/admin/actions.ts` — Validated admin-only `@poornima.org` Server Actions with dependent-record safe delete and anti-self-lockout guard
  - `src/app/admin/` (`page.tsx`, `academics/page.tsx`, `users/page.tsx`, `mappings/page.tsx`, `loading.tsx`, `error.tsx`) & `src/components/admin/*`
- **Installable PWA, Reporting/CSV Export & Accessibility Polish (Stage 5)**:
  - `src/app/manifest.ts` & `public/icons/` (`icon-192x192.png`, `icon-512x512.png`, `icon-maskable-512x512.png`, `apple-touch-icon.png`)
  - `src/lib/pwa/cache-policy.ts` & `public/sw.js` — Pure testable cache policy + auditable Service Worker caching ONLY non-sensitive static shell assets
  - `src/components/pwa/` (`pwa-register.tsx`, `install-prompt.tsx`, `offline-retry-button.tsx`) & `src/app/offline/page.tsx`
  - `src/lib/export/csv.ts` & `src/app/api/teacher/submissions/export/route.ts` — Formula-safe RFC 4180 CSV export with `Content-Disposition: attachment` and `Cache-Control: no-store, private`
- **Production Hardening, Security Verification & Deployment Documentation (Stage 6)**:
  - `next.config.ts` — Global security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), `/sw.js` non-caching + `Service-Worker-Allowed: /`, and defense-in-depth `Cache-Control: no-store, private` on `/api/:path*`, `/auth/:path*`, `/student/:path*`, `/teacher/:path*`, and `/admin/:path*`
  - `src/lib/security/__tests__/security-invariants.test.ts` — Automated contract & security invariant suite verifying `sw.js`/`cache-policy.ts` parity, server-only `SUPABASE_SERVICE_ROLE_KEY` isolation, `.env.example` hygiene, RLS on all 10 tables, private storage bucket, triggers, and synthetic 4-section seed contract
  - `src/middleware.test.ts` — Dedicated unit tests for `src/middleware.ts` verifying `@poornima.org` enforcement, role isolation across `/student`, `/teacher`, `/admin`, inactive profile sign-out, and `no-store, private` headers
  - `DEPLOYMENT.md` & `README.md` — Complete production deployment guide, operational runbook, and developer quickstart

### PostgreSQL Schema (`supabase/migrations/`)
1. `semesters` — Configurable academic years & semesters.
2. `sections` — Linked to `semesters`; seeded in dev with **exactly 4 sections** (`Section A — CS`, `Section B — CS`, `Section C — CS`, `Section D — CS(R)`).
3. `subjects` — Linked to `semesters`; supports `theory`, `lab`, and `both` components.
4. `profiles` — 1:1 with `auth.users(id)`, enforces `public.is_poornima_email(email)`, stores `role` (`student` | `teacher` | `admin`), `full_name`, `roll_number`, `section_id`, `department`, `is_active`.
5. `teacher_subject_sections` — Many-to-many mapping of faculty to subjects and sections.
6. `assignments` — Subject-wise, section-targeted assignments with deadlines, instructions, and max marks.
7. `lab_experiments` — Numbered lab experiments per `(subject_id, section_id)` with aim, instructions, deadlines, and max marks.
8. `attachments` — Metadata for private PDFs & photos in bucket `academic-materials` (linked to either an assignment or a lab experiment).
9. `student_task_progress` — Student-owned personal completion tracking (`not_started`, `in_progress`, `completed`, `personal_notes`).
10. `submissions` — Faculty-verified official status (`pending`, `submitted`, `verified`, `needs_revision`, `rejected`), `marks`, `faculty_remarks`, `verified_by`, `verified_at`.

### Security & RLS Invariants (`20260101000001_initial_schema.sql` & `20260101000002_rls_and_storage.sql`)
- **4-Layer `@poornima.org` Enforcement**: OAuth `hd=poornima.org`, `/auth/callback`, `src/middleware.ts`, and DB trigger + RLS helpers.
- **Anti-Privilege Escalation**: `handle_new_user()` always assigns `role = 'student'`; `prevent_profile_privilege_escalation()` trigger + RLS `WITH CHECK` prevent non-admins from changing `role`, `email`, `section_id`, or `is_active`; admin Server Actions block self-demotion and self-deactivation.
- **Submission Integrity**: Students have `SELECT`-only RLS on `submissions`; only assigned faculty (`is_teacher_for(subject_id, section_id)`) and admins can create/update verification status, marks, or remarks.
- **Private Storage (`academic-materials`)**: `public = false`, 10 MB limit, PDF/JPEG/PNG/WebP only, `storage.objects` RLS policies, 60-second signed URLs, `Cache-Control: no-store, private`, and zero raw storage path exposure to clients.
- **PWA Strict Cache Isolation**: `public/sw.js` and `src/lib/pwa/cache-policy.ts` (verified in sync by automated tests) cache ONLY static shell assets and strictly bypass `/api/*`, `/auth/*`, `/student*`, `/teacher*`, `/admin*`, `/login`, `/unauthorized`, `/sw.js`, Supabase URLs, `Authorization`/`Next-Action`/`RSC`/`?_rsc=`, non-GET methods, and `no-store`/`private`/`Set-Cookie` responses. Sign-out purges Cache Storage via `clearPwaCaches()`.
- **Service-Role Isolation**: `src/lib/supabase/admin.ts` imports `server-only`, reads `SUPABASE_SERVICE_ROLE_KEY`, and is never imported by any client component (verified by automated tests).

---

## 4. Roadmap Across All 6 Stages

| Stage | Scope | Status |
| --- | --- | --- |
| **Stage 1** | Foundation (Next.js App Router, strict TS, Tailwind v4, Vitest), PIET Jaipur design system, landing/sign-in & role shells, Supabase schema + RLS + private storage + synthetic seed data, server-side `@poornima.org` auth scaffolding, `CONTEXT.md` | **Completed** |
| **Stage 2** | Student Portal Core: section-scoped assignments & lab experiments feed, subject & status filters, personal completion checklist (`student_task_progress`), read-only faculty-verified submission view, signed-URL private attachment viewer (`/api/attachments/[id]/signed-url`) | **Completed** |
| **Stage 3** | Faculty Portal Core: assigned subject-section workspace, create/edit/publish assignments & lab manuals/experiments across one or multiple sections, private PDF/photo upload & delete in `academic-materials`, individual + bulk student roster submission verification, marks & faculty remarks | **Completed** |
| **Stage 4** | Admin Portal Core: semester/section/subject management, user directory & role/section provisioning (via RLS-enforced admin Server Actions with anti-self-lockout), `teacher_subject_sections` mapping UI | **Completed** |
| **Stage 5** | Polish, Installable PWA, Notifications & Reporting: installable PWA manifest & service worker (strictly excluding sensitive auth, API, signed-URL, and private attachment data from service worker cache), deadline indicators, completion analytics for faculty/admin, CSV export of verified marks, accessibility & mobile UX refinements | **Completed** |
| **Stage 6** | Production Hardening, Security Audit, Automated Security/Contract Verification Suite, Middleware Unit Tests, Deployment Documentation (`DEPLOYMENT.md`, `README.md`), Production Build & Runtime Verification | **Completed** |

---

## 5. Technical Decisions & Reasoning

1. **Next.js 15 App Router with `src/middleware.ts`**: First-class Server Components, Route Handlers, Vercel ergonomics, and edge-ready session refresh + domain/role guards.
2. **Tailwind CSS v4 (`@tailwindcss/postcss`) with `@theme` Tokens**: Centralizes PIET Jaipur academic design tokens in `src/app/globals.css` with zero runtime overhead.
3. **System/Webfont Stack in CSS Variables**: Keeps CI and air-gapped builds 100% deterministic without external font fetches at build time.
4. **Separate `student_task_progress` vs `submissions` Tables**: Cleanly isolates student-editable personal checklists from faculty-verified official records, keeping RLS simple and tamper-proof.
5. **Select-Then-Update/Insert for Partial Unique Indexes**: Avoids PostgREST `ON CONFLICT` limitations on partial unique indexes (`WHERE assignment_id IS NOT NULL` / `WHERE lab_experiment_id IS NOT NULL`).
6. **Isomorphic Pure Helpers + `server-only` Queries**: Keeps client components decoupled from `next/headers` while stripping raw `storage_path` and `storage_bucket` before data crosses the Server-to-Client boundary.
7. **Strictly Synthetic Seed Data (`supabase/seed.sql`)**: Protects student privacy by ensuring zero real PIET student names, roll numbers, or personal details are ever committed to Git.
8. **Defense-in-Depth `Cache-Control: no-store, private` Across Layers**: Enforced in Route Handlers, `src/middleware.ts`, and `next.config.ts` across `/api/*`, `/auth/*`, `/student/*`, `/teacher/*`, and `/admin/*`, paired with `public/sw.js` static-only allowlisting.

---

## 6. Operational Prerequisites Before Public Launch

StudentHub is code-complete and verified locally, and intentionally **not publicly deployed** from this environment. Before launching for PIET Jaipur students and faculty, an institutional operator must complete the steps in [`DEPLOYMENT.md`](./DEPLOYMENT.md):

1. **Provision Supabase Project**: Create the production Supabase project and apply `supabase/migrations/20260101000001_initial_schema.sql` and `20260101000002_rls_and_storage.sql` (**never** run `supabase/seed.sql` in production).
2. **Configure Google OAuth**: Set up Google Cloud Console OAuth credentials (Internal Google Workspace for `poornima.org` recommended) and configure Supabase Auth Provider + Redirect URLs.
3. **Bootstrap First Admin**: Have the institutional coordinator sign in once with `@poornima.org`, then promote their profile to `role = 'admin'` via Supabase SQL Editor.
4. **Configure Vercel Environment Variables**: Set `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and server-only `SUPABASE_SERVICE_ROLE_KEY`.
5. **Run Post-Deployment Checklist**: Execute all 5 live verification checks in `DEPLOYMENT.md` (domain rejection, role isolation, private signed URLs, PWA Cache Storage audit, and CSV export).

---

## 7. Verification & Test Results

### Stages 1–5 Verification Summary
- **Stage 1**: `lint`, `typecheck`, `test` (3 files, 13 tests), `build` — **All Passed**.
- **Stage 2**: `lint`, `typecheck`, `test` (8 files, 41 tests), `build` — **All Passed**.
- **Stage 3**: `lint`, `typecheck`, `test` (12 files, 68 tests), `build` — **All Passed**.
- **Stage 4**: `lint`, `typecheck`, `test` (15 files, 85 tests), `build` — **All Passed**.
- **Stage 5**: `lint`, `typecheck`, `test` (19 files, 108 tests), `build` — **All Passed**.

### Stage 6 (Final) Verification Results
- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors)
- `npm test` (`vitest run`): **Passed** — **21 test files, 126 tests passing** (108 Stage 1–5 tests + 18 new Stage 6 tests):
  - `src/lib/security/__tests__/security-invariants.test.ts` (10 tests) — exact parity between `public/sw.js` and `src/lib/pwa/cache-policy.ts`, `import "server-only"` and zero client imports of `supabase/admin` / `SUPABASE_SERVICE_ROLE_KEY`, `.env.example` completeness & zero real secrets, `ENABLE ROW LEVEL SECURITY` on all 10 tables, private bucket `public = false`, `@poornima.org` & privilege-escalation triggers, and synthetic 4-section seed contract
  - `src/middleware.test.ts` (8 tests, Node environment) — missing-config redirect with `no-store, private`, non-`@poornima.org` sign-out & rejection, unauthenticated redirects to `/login?next=...`, inactive profile sign-out, strict role isolation (`student`, `teacher`, `admin`), and authenticated `/login` redirect
- `npm run build` (`next build`): **Passed** — all 24 App Router routes + `Middleware` compiled cleanly
- **Local Production Server Verification (`npx next start -p 3100`)**: **Passed**
  - `GET /` → `200 OK` with `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `GET /login` → `200 OK` with `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`
  - `GET /offline` → `200 OK`
  - `GET /manifest.webmanifest` → `200 OK` (`application/manifest+json`) with valid PIET StudentHub manifest
  - `GET /sw.js` → `200 OK` with `Cache-Control: no-cache, no-store, must-revalidate` and `Service-Worker-Allowed: /`
  - `GET /student` (without Supabase env) → `307 Temporary Redirect` to `/login?error=missing_config` with `Cache-Control: no-store, private` and `Pragma: no-cache`
  - Headless Chrome screenshots of `/`, `/login`, and `/offline` inspected and confirmed clean layout with zero clipping or overflow.

### Phase 2 Security Remediation Results
- **Dependency Audit (`npm audit`)**: **0 vulnerabilities** (resolved all 7 reported vulnerabilities: 2 moderate, 3 high, 2 critical)
  - Upgraded `vitest` (`^5.1.2`) and `jsdom` (`^31.3.0`)
  - Applied `overrides` for `postcss` (`^8.5.35`, deduped across `next@15.5.31`, `vite`, and `@tailwindcss/postcss`), `parse5` (`^8.1.1`), and `tinypool` (`^2.2.0`)
- **Database Migration (`supabase/migrations/20260101000003_security_remediation.sql`)**:
  - Converted 17 destructive `ON DELETE CASCADE` foreign keys on academic records (`profiles`, `teacher_subject_sections`, `assignments`, `lab_experiments`, `attachments`, `student_task_progress`, `submissions`) to `ON DELETE RESTRICT`
  - Added DB-level marks integrity trigger (`enforce_submission_marks_integrity`), verifier audit field normalization, and `max_marks` lowering guards (`prevent_assignment_max_marks_below_existing`, `prevent_lab_max_marks_below_existing`)
  - Enforced DB-level admin self-lockout and last-active-admin protection on both `UPDATE` and `DELETE` (`prevent_profile_privilege_escalation`, `prevent_admin_lockout_on_delete`) with advisory locking
  - Added `enforce_attachment_consistency` trigger validating parent `(section_id, subject_id)` match and canonical `storage_path` prefix; hardened `storage.objects` policies with `safe_parse_uuid` and explicit `is_published = true` check for students
  - Added partial unique index `idx_semesters_single_active` and atomic transactional RPCs (`set_active_semester_atomic`, `create_semester_atomic`, `update_semester_atomic`)
  - Added privacy-preserving aggregate RPC `get_teacher_progress_summary` returning section-level completion counts only (no student IDs, names, or `personal_notes` exposed)
- **Application Hardening**:
  - `src/app/admin/actions.ts` now uses transactional semester RPCs and surfaces DB `42501`/`23514` safety errors cleanly
  - `src/app/teacher/actions.ts` blocks deletion of assignments/lab experiments with existing submissions, progress, or attachments (recommending unpublish instead) and surfaces `23514` marks integrity errors
  - `src/app/api/teacher/attachments/route.ts` enforces magic-byte signature verification for PDF, JPEG, PNG, and WebP uploads
  - `src/app/api/teacher/attachments/[id]/route.ts` deletes DB metadata before removing private storage objects so DB failures never destroy live files
  - `src/lib/queries/teacher.ts`, `src/app/teacher/submissions/page.tsx`, and `src/components/teacher/submissions-verifier.tsx` surface the aggregated self-reported completion summary while keeping individual student checklists private
- **Verification**:
  - `npm run lint`: **Passed** (0 errors, 0 warnings)
  - `npm run typecheck`: **Passed** (0 errors)
  - `npm test`: **Passed** — **21 test files, 131 tests passing** (+5 new Phase 2 remediation tests)
  - `npm run build`: **Passed** — all 24 App Router routes + `Middleware` compiled cleanly
- **External Blockers for Phase 3**:
  - Supabase CLI is not authenticated (`AccessTokenRequiredError`) — requires user sign-in (`supabase login` or `SUPABASE_ACCESS_TOKEN`) or dedicated Supabase project credentials to proceed without touching existing Supabase projects.
  - Google OAuth Client ID and Secret (restricted to `@poornima.org`) required for Auth configuration.

---

## 8. Handoff Notes for Future Engineers / AI Agents

- **Always preserve the automated security invariants**: Run `npm test` after any change to `public/sw.js`, `src/lib/pwa/cache-policy.ts`, `src/middleware.ts`, `src/lib/supabase/admin.ts`, `.env.example`, or `supabase/`. The Stage 6 security suite will immediately catch drift or accidental client-side secret exposure.
- **Do not add client-side caching for authenticated routes**: Any future PWA enhancements must keep `FORBIDDEN_PATH_PREFIXES` intact and never cache `/api/*`, `/auth/*`, `/student*`, `/teacher*`, `/admin*`, or Supabase URLs.
- **Keep `student_task_progress` and `submissions` strictly separated**: Students must never be granted write permissions on `submissions`.
- **When adding new database migrations**: Never edit the existing Stage 1 migrations once applied to production; add new timestamped SQL files under `supabase/migrations/` and enable RLS on every new table.
