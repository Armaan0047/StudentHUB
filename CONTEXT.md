# StudentHub — PIET Jaipur (`CONTEXT.md`)

> **Single Source of Truth** for architecture, schema, security invariants, development stage, test results, and stage-by-stage roadmap.

---

## 1. Current Development Stage

- **Current Stage**: **Stage 1 — Complete** (Foundation, Database Schema, Security Architecture, Design System & `CONTEXT.md`)
- **Next Stage**: **Stage 2 — Student Portal Core** (Section-scoped Assignments & Lab Experiments feed, Personal Completion Tracking, Private Signed-URL Attachment Viewer, and Student Profile View)

---

## 2. Complete Product Scope

**StudentHub** is the official academic workflow portal for **Poornima Institute of Engineering & Technology (PIET), Jaipur** (initially targeting **B.Tech 2nd Year — Computer Science & Engineering**, configurable for future semesters and years).

### Institutional Academic Scope
- **Allowed Email Domain**: `@poornima.org` exclusively (enforced at Google OAuth `hd` hint, Next.js auth callback, Next.js middleware, RLS helpers, and `auth.users` PostgreSQL trigger).
- **Configured B.Tech 2nd Year Sections (Exactly 4 Sections)**:
  1. `Section A — CS`
  2. `Section B — CS`
  3. `Section C — CS`
  4. `Section D — CS(R)`
- **User Roles**:
  - `student`: Views published assignments, lab experiments, and private attachments for their own section; manages their own personal completion checklist (`student_task_progress`); views read-only faculty-verified submission status, marks, and remarks (`submissions`).
  - `teacher`: Creates/manages assignments, lab experiments, and private attachments ONLY for their mapped `(subject_id, section_id)` pairs in `teacher_subject_sections`; verifies student submissions, assigns marks, and writes faculty remarks for their sections.
  - `admin`: Manages semesters, sections, subjects, user roles/section assignments, and `teacher_subject_sections` mappings across the institution.

---

## 3. Architecture & Database Structure

### Application Stack
- **Framework**: Next.js 15 (App Router) + React 19 + strict TypeScript (`noUncheckedIndexedAccess`, `noImplicitOverride`, `strict`)
- **Styling**: Tailwind CSS v4 with custom PIET Jaipur academic design tokens (`src/app/globals.css`)
- **Backend / Auth / Storage**: Supabase (PostgreSQL + Row Level Security + Google OAuth + Private Storage)
- **Testing**: Vitest + React Testing Library + jsdom
- **Deployment Target**: Vercel

### Key Application Paths
- `src/app/page.tsx` — Branded PIET StudentHub landing & institutional sign-in entry
- `src/app/login/page.tsx` — Institutional Google OAuth sign-in with domain/config error handling
- `src/app/unauthorized/page.tsx` — Role-mismatch access restriction screen
- `src/app/student/`, `src/app/teacher/`, `src/app/admin/` — Role-scoped layout shells protected by middleware and server-side `requireRoleContext()`
- `src/app/auth/callback/route.ts` — OAuth PKCE code exchange + strict server-side `@poornima.org` check + role-based redirect
- `src/app/auth/sign-out/route.ts` — POST sign-out handler
- `src/middleware.ts` — Session refresh, `@poornima.org` domain guard, and role-scoped route protection
- `src/lib/supabase/` — `browser.ts`, `server.ts`, `admin.ts` (`import 'server-only'`), `env.ts`, `database.types.ts`
- `src/lib/auth/` — `domain.ts`, `roles.ts`, `session.ts`
- `src/components/ui/` — `Button`, `Card`, `Badge`, `LoadingState`, `Skeleton`, `EmptyState`, `ErrorState`, `SuccessState`
- `src/components/layout/role-shell.tsx` — Mobile-first responsive shell (sticky top header, desktop sidebar, mobile bottom nav)

### PostgreSQL Schema (`supabase/migrations/`)
1. `semesters` — Configurable academic years & semesters (seeded with B.Tech 2nd Year Semester 3 & active Semester 4).
2. `sections` — Linked to `semesters`; seeded with **exactly 4 sections** (`A — CS`, `B — CS`, `C — CS`, `D — CS(R)`).
3. `subjects` — Linked to `semesters`; supports `theory`, `lab`, and `both` components.
4. `profiles` — 1:1 with `auth.users(id)`, enforces `public.is_poornima_email(email)`, stores `role` (`student` | `teacher` | `admin`), `full_name`, `roll_number`, `section_id`, `department`, `is_active`.
5. `teacher_subject_sections` — Many-to-many mapping of faculty to subjects and sections.
6. `assignments` — Subject-wise, section-targeted assignments with deadlines, instructions, and max marks.
7. `lab_experiments` — Numbered lab experiments per `(subject_id, section_id)` with aim, instructions, deadlines, and max marks.
8. `attachments` — Metadata for private PDFs & photos in bucket `academic-materials` (linked to either an assignment or a lab experiment).
9. `student_task_progress` — Student-owned personal completion tracking (`not_started`, `in_progress`, `completed`, `personal_notes`).
10. `submissions` — Faculty-verified official status (`pending`, `submitted`, `verified`, `needs_revision`, `rejected`), `marks`, `faculty_remarks`, `verified_by`, `verified_at`.

### Security & RLS Invariants (`20260101000001_initial_schema.sql` & `20260101000002_rls_and_storage.sql`)
- **4-Layer `@poornima.org` Enforcement**:
  1. Google OAuth `hd: 'poornima.org'` hint
  2. Server-side check in `/auth/callback` (signs out and rejects non-`@poornima.org` accounts)
  3. Server-side check in `src/middleware.ts` on every request
  4. Database `BEFORE INSERT OR UPDATE` trigger on `auth.users` + `CHECK (public.is_poornima_email(email))` on `public.profiles` + `has_valid_poornima_session()` in RLS policies
- **Anti-Privilege Escalation**:
  - New users are always provisioned as `role = 'student'` by `handle_new_user()` (never trusting client `user_metadata`).
  - `prevent_profile_privilege_escalation()` trigger + RLS `WITH CHECK` prevent non-admin authenticated users from changing `role`, `email`, `section_id`, or `is_active`.
- **Submission Integrity**:
  - Students have `SELECT`-only RLS on `submissions`; only assigned faculty (`is_teacher_for(subject_id, section_id)`) and admins can create/update verification status, marks, or remarks.
- **Private Storage (`academic-materials`)**:
  - Bucket is `public = false`, 10 MB limit, restricted to `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.
  - `storage.objects` RLS policies ensure files are only accessible via signed URLs to authorized `@poornima.org` users in the matching role/section.
- **Service-Role Isolation**:
  - `src/lib/supabase/admin.ts` imports `server-only` and reads `SUPABASE_SERVICE_ROLE_KEY` (never `NEXT_PUBLIC_`).

---

## 4. Roadmap Across All 6 Stages

| Stage | Scope | Status |
| --- | --- | --- |
| **Stage 1** | Foundation (Next.js App Router, strict TS, Tailwind v4, Vitest), PIET Jaipur design system, landing/sign-in & role shells, Supabase schema + RLS + private storage + synthetic seed data, server-side `@poornima.org` auth scaffolding, `CONTEXT.md` | **Completed** |
| **Stage 2** | Student Portal Core: section-scoped assignments & lab experiments feed, subject filters, personal completion checklist (`student_task_progress`), read-only faculty-verified submission view, signed-URL private attachment viewer | Pending |
| **Stage 3** | Faculty Portal Core: assigned subject-section workspace, create/edit/publish assignments & lab experiments, private PDF/photo upload to `academic-materials`, student roster submission verification, marks & faculty remarks | Pending |
| **Stage 4** | Admin Portal Core: semester/section/subject management, user directory & role/section provisioning (via server-side admin client / RLS), `teacher_subject_sections` mapping UI | Pending |
| **Stage 5** | Polish, Notifications & Reporting: deadline indicators, completion analytics for faculty/admin, CSV export of verified marks, accessibility & mobile UX refinements | Pending |
| **Stage 6** | Production Hardening & Launch: end-to-end integration tests against Supabase, security audit of RLS & signed URLs, Vercel production deployment checklist, operational runbook | Pending |

---

## 5. Technical Decisions & Reasoning

1. **Next.js 15 App Router with `src/middleware.ts`**: Chosen for first-class Server Components, Route Handlers, Vercel deployment ergonomics, and native `src/middleware.ts` support for Supabase SSR session refresh and domain/role guards.
2. **Tailwind CSS v4 (`@tailwindcss/postcss`) with `@theme` Tokens**: Keeps custom PIET Jaipur academic color and typography tokens centralized in `src/app/globals.css` with zero extra runtime overhead.
3. **System/Webfont Stack in CSS Variables**: Avoids build-time external network fetches so CI and air-gapped builds remain 100% deterministic while keeping refined editorial typography.
4. **Separate `student_task_progress` vs `submissions` Tables**: Cleanly isolates student-editable personal checklists from faculty-verified official records, making RLS policies simple, auditable, and tamper-proof.
5. **Strictly Synthetic Seed Data (`supabase/seed.sql`)**: Protects student privacy by never committing real PIET student names, roll numbers, or personal details to Git.

---

## 6. Known Issues & Blockers

- **Supabase Environment Provisioning**: Live Google OAuth sign-in requires creating a Supabase project, configuring the Google OAuth provider, running `supabase/migrations/*.sql` (and optionally `supabase/seed.sql` in dev), and setting `.env.local` / Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). Until configured, `/login` gracefully surfaces a configuration notice rather than failing with a 500 error.
- **No blockers** for Stage 2 development.

---

## 7. Stage 1 Verification & Test Results

- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors)
- `npm test` (`vitest run`): **Passed** — 3 test files, 13 tests passing:
  - `src/lib/auth/__tests__/domain.test.ts` (5 tests) — `@poornima.org` exact matching, case/whitespace normalization, subdomain/lookalike rejection, malformed input rejection
  - `src/lib/auth/__tests__/roles.test.ts` (4 tests) — role validation, home path mapping, protected route detection, strict role isolation
  - `src/components/ui/__tests__/primitives.test.tsx` (4 tests) — `Button`, `Card`, `Badge`, `LoadingState`, `EmptyState`, `ErrorState`, `SuccessState`, `RoleShell`
- `npm run build` (`next build`): **Passed** (all 11 routes + middleware built cleanly)

---

## 8. Exact Next Steps for Stage 2

1. **Student Data Queries (`src/lib/queries/student.ts`)**:
   - Build server-side queries using `createSupabaseServerClient()` to fetch the student's active section details, subjects for the active semester, published `assignments`, published `lab_experiments`, attached `attachments`, personal `student_task_progress`, and read-only `submissions`.
2. **Signed URL Route Handler (`src/app/api/attachments/[id]/signed-url/route.ts`)**:
   - Verify authenticated `@poornima.org` session, confirm access via RLS on `attachments`, generate a short-lived signed URL (e.g., 60 seconds) from private bucket `academic-materials`, and return it without exposing storage paths publicly.
3. **Student Portal Pages & Navigation (`/student`)**:
   - Expand `/student` navigation with real routes: Overview (`/student`), Assignments (`/student/assignments`), Lab Experiments (`/student/labs`), and Submissions (`/student/submissions`).
   - Implement optimistic personal progress toggles (`not_started` / `in_progress` / `completed`) via Server Actions writing to `student_task_progress`.
4. **Stage 2 Tests**:
   - Add unit tests for student query transformers, deadline formatting, progress Server Actions, and signed-URL authorization guards.
