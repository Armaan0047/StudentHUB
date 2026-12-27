# StudentHub — PIET Jaipur (`CONTEXT.md`)

> **Single Source of Truth** for architecture, schema, security invariants, development stage, test results, and stage-by-stage roadmap.

---

## 1. Current Development Stage

- **Current Stage**: **Stage 4 — Complete** (Admin Portal Core — Configurable Academic Structure, User Directory & RBAC Provisioning with Anti-Self-Lockout, and Multi-Section Teacher-Subject-Section Mappings)
- **Next Stage**: **Stage 5 — Polish, Installable PWA, Analytics & CSV Export** (Installable PWA excluding sensitive/authenticated data from SW cache, deadline/completion analytics & CSV export of verified marks, mobile UX & accessibility polish)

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
- **Auth & Shell (Stage 1)**:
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
- **Student Portal Core & Private Attachments (Stage 2)**:
  - `src/lib/queries/student-helpers.ts` — Isomorphic pure helpers for deadline categorization (`overdue`, `due_soon`, `upcoming`, `no_deadline`), completion summaries, input validation, and safe data transformers (stripping raw `storage_path` and `storage_bucket`)
  - `src/lib/queries/student.ts` — Server-only RLS-enforced data access layer loading student section, active semester, subjects, published assignments, lab experiments, personal progress, and read-only submissions via `createSupabaseServerClient()`
  - `src/app/api/attachments/[id]/signed-url/route.ts` — Authenticated `@poornima.org` Route Handler enforcing RLS on `attachments` and `storage.objects`, returning 60-second signed URLs with `Cache-Control: no-store, private`
  - `src/app/student/actions.ts` — Validated Server Action (`updateStudentTaskProgress`) mutating ONLY the student's own `student_task_progress` (never `submissions`) and revalidating `/student` routes
  - `src/app/student/layout.tsx` — Dynamic (`force-dynamic`) student shell with real navigation: Overview (`/student`), Assignments (`/student/assignments`), Labs (`/student/labs`), and Submissions (`/student/submissions`)
  - `src/app/student/page.tsx` — Student Overview (section/semester header, completion metrics, upcoming deadlines, recent faculty feedback, quick subject cards)
  - `src/app/student/assignments/page.tsx` — Subject-wise assignments list with subject, checklist, and verification filters
  - `src/app/student/labs/page.tsx` — Laboratory manuals & experiment-wise instructions grouped by lab subject
  - `src/app/student/submissions/page.tsx` — Consolidated read-only view of faculty-verified statuses, marks, and remarks
  - `src/app/student/loading.tsx`, `src/app/student/*/loading.tsx`, `src/app/student/error.tsx` — Route-level loading skeletons and error boundary
  - `src/components/attachments/attachment-viewer.tsx` — Accessible Private Attachment Viewer modal fetching fresh signed URLs on demand for images (`<img>`) and PDFs (embedded viewer + open/download fallback) with loading, error, and retry states
  - `src/components/student/` — `status-badges.tsx`, `task-progress-control.tsx`, `submission-readonly-panel.tsx`, `assignments-board.tsx`, `labs-board.tsx`, `submissions-board.tsx`
- **Faculty / Teacher Portal Core (Stage 3)**:
  - `src/lib/queries/teacher-helpers.ts` — Isomorphic pure helpers for assignment/lab creation & edit validation, attachment MIME/size/filename validation, RLS-aligned private storage path builder (`sections/<section_id>/subjects/<subject_id>/<kind>/<item_id>/<uuid>-<sanitized_name>`), marks bounds validation (`0 <= marks <= max_marks`), individual & bulk submission verification validation, and data assemblers
  - `src/lib/queries/teacher.ts` — Server-only RLS-enforced data access layer loading teacher `teacher_subject_sections` mappings, assignments, lab experiments, safe attachment metadata (`toSafeAttachment`), submission counts, and section student rosters
  - `src/app/api/teacher/attachments/route.ts` & `src/app/api/teacher/attachments/[id]/route.ts` — Authenticated `@poornima.org` faculty/admin private upload (`POST`) and delete (`DELETE`) Route Handlers enforcing MIME/10 MB limits, teacher subject-section mapping checks, `storage.objects` RLS, automatic storage cleanup on DB failure, and `Cache-Control: no-store, private`
  - `src/app/teacher/actions.ts` — Validated Server Actions (`createAssignment`, `updateAssignment`, `toggleAssignmentPublish`, `deleteAssignment`, `createLabExperiment`, `updateLabExperiment`, `toggleLabExperimentPublish`, `deleteLabExperiment`, `verifyStudentSubmission`, `bulkVerifySubmissions`) supporting multi-section publishing, partial-unique-index-safe select-then-update/insert, and `/teacher*` + `/student*` revalidation
  - `src/app/teacher/layout.tsx` — Dynamic (`force-dynamic`) faculty shell with Overview (`/teacher`), Assignments (`/teacher/assignments`), Labs (`/teacher/labs`), and Submissions (`/teacher/submissions`)
  - `src/app/teacher/page.tsx`, `src/app/teacher/assignments/page.tsx`, `src/app/teacher/labs/page.tsx`, `src/app/teacher/submissions/page.tsx` — Desktop-optimized, responsive faculty workspace pages with route-level `loading.tsx` skeletons and `/teacher/error.tsx` error boundary
  - `src/components/teacher/` — `attachment-manager.tsx`, `assignments-manager.tsx`, `labs-manager.tsx`, `submissions-verifier.tsx`
- **Admin Portal Core (Stage 4)**:
  - `src/lib/queries/admin-helpers.ts` — Isomorphic pure helpers for semester/section/subject validation, user role/section/status validation with strict anti-self-lockout protection, bulk student section validation, teacher-subject-section same-semester & duplicate compatibility checks, dataset assemblers, unmapped subject-section gap detection, and overview KPI computation
  - `src/lib/queries/admin.ts` — Server-only RLS-enforced data access layer loading semesters, sections (with student counts), subjects, profiles directory, `teacher_subject_sections` mappings, unmapped pairs, and institutional KPIs via `createSupabaseServerClient()`
  - `src/app/admin/actions.ts` — Validated admin-only `@poornima.org` Server Actions (`createSemester`, `updateSemester`, `setActiveSemester`, `deleteSemester`, `createSection`, `updateSection`, `deleteSection`, `createSubject`, `updateSubject`, `deleteSubject`, `updateUserProfile`, `bulkAssignStudentSection`, `createTeacherMapping`, `deleteTeacherMapping`) with dependent-record safe delete, anti-self-lockout guard, multi-section mapping, and `/admin*` + `/teacher*` + `/student*` revalidation
  - `src/app/admin/layout.tsx` — Dynamic (`force-dynamic`) administration shell with real navigation: Overview (`/admin`), Academics (`/admin/academics`), Users (`/admin/users`), and Mappings (`/admin/mappings`)
  - `src/app/admin/page.tsx`, `src/app/admin/academics/page.tsx`, `src/app/admin/users/page.tsx`, `src/app/admin/mappings/page.tsx` — Desktop-optimized, responsive admin workspace pages with route-level `loading.tsx` skeletons and `/admin/error.tsx` error boundary
  - `src/components/admin/` — `academics-manager.tsx`, `users-directory.tsx`, `mappings-manager.tsx`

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
  - Student Server Actions (`src/app/student/actions.ts`) strictly validate inputs and write ONLY to `student_task_progress`.
- **Private Storage (`academic-materials`)**:
  - Bucket is `public = false`, 10 MB limit, restricted to `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.
  - `storage.objects` RLS policies + `/api/attachments/[id]/signed-url` ensure files are only accessible via 60-second signed URLs to authorized `@poornima.org` users in the matching role/section, with `Cache-Control: no-store, private` and zero raw storage key exposure.
- **Service-Role Isolation**:
  - `src/lib/supabase/admin.ts` imports `server-only` and reads `SUPABASE_SERVICE_ROLE_KEY` (never `NEXT_PUBLIC_`).

---

## 4. Roadmap Across All 6 Stages

| Stage | Scope | Status |
| --- | --- | --- |
| **Stage 1** | Foundation (Next.js App Router, strict TS, Tailwind v4, Vitest), PIET Jaipur design system, landing/sign-in & role shells, Supabase schema + RLS + private storage + synthetic seed data, server-side `@poornima.org` auth scaffolding, `CONTEXT.md` | **Completed** |
| **Stage 2** | Student Portal Core: section-scoped assignments & lab experiments feed, subject & status filters, personal completion checklist (`student_task_progress`), read-only faculty-verified submission view, signed-URL private attachment viewer (`/api/attachments/[id]/signed-url`) | **Completed** |
| **Stage 3** | Faculty Portal Core: assigned subject-section workspace, create/edit/publish assignments & lab manuals/experiments across one or multiple sections, private PDF/photo upload & delete in `academic-materials`, individual + bulk student roster submission verification, marks & faculty remarks | **Completed** |
| **Stage 4** | Admin Portal Core: semester/section/subject management, user directory & role/section provisioning (via RLS-enforced admin Server Actions with anti-self-lockout), `teacher_subject_sections` mapping UI | **Completed** |
| **Stage 5** | Polish, Installable PWA, Notifications & Reporting: installable PWA manifest & service worker (strictly excluding sensitive auth, API, signed-URL, and private attachment data from service worker cache), deadline indicators, completion analytics for faculty/admin, CSV export of verified marks, accessibility & mobile UX refinements | Pending |
| **Stage 6** | Production Hardening & Launch: end-to-end integration tests against Supabase, security audit of RLS, signed URLs & PWA cache isolation, Vercel production deployment checklist, operational runbook | Pending |

---

## 5. Technical Decisions & Reasoning

1. **Next.js 15 App Router with `src/middleware.ts`**: Chosen for first-class Server Components, Route Handlers, Vercel deployment ergonomics, and native `src/middleware.ts` support for Supabase SSR session refresh and domain/role guards.
2. **Tailwind CSS v4 (`@tailwindcss/postcss`) with `@theme` Tokens**: Keeps custom PIET Jaipur academic color and typography tokens centralized in `src/app/globals.css` with zero extra runtime overhead.
3. **System/Webfont Stack in CSS Variables**: Avoids build-time external network fetches so CI and air-gapped builds remain 100% deterministic while keeping refined editorial typography.
4. **Separate `student_task_progress` vs `submissions` Tables**: Cleanly isolates student-editable personal checklists from faculty-verified official records, making RLS policies simple, auditable, and tamper-proof.
5. **Select-Then-Update/Insert for `student_task_progress`**: Because `student_task_progress` uses partial unique indexes (`WHERE assignment_id IS NOT NULL` / `WHERE lab_experiment_id IS NOT NULL`), the Server Action looks up an existing row before updating or inserting rather than relying on PostgREST `ON CONFLICT`, avoiding PostgreSQL `42P10` constraint errors.
6. **Isomorphic Pure Helpers (`student-helpers.ts`) + `server-only` Queries (`student.ts`)**: Keeps client components completely decoupled from `next/headers` while stripping raw `storage_path` and `storage_bucket` fields before data crosses the Server-to-Client boundary.
7. **Strictly Synthetic Seed Data (`supabase/seed.sql`)**: Protects student privacy by never committing real PIET student names, roll numbers, or personal details to Git.

---

## 6. Known Issues & Blockers

- **Supabase Environment Provisioning**: Live Google OAuth sign-in requires creating a Supabase project, configuring the Google OAuth provider, running `supabase/migrations/*.sql` (and optionally `supabase/seed.sql` in dev), and setting `.env.local` / Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). Until configured, `/login` gracefully surfaces a configuration notice rather than failing with a 500 error.
- **No blockers** for Stage 5 development.

---

## 7. Verification & Test Results

### Stage 1 Verification
- `npm run lint`, `npm run typecheck`, `npm test` (3 test files, 13 tests), `npm run build` — **All Passed**.

### Stage 2 Verification
- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors)
- `npm test` (`vitest run`): **Passed** — 8 test files, 41 tests passing:
  - `src/lib/auth/__tests__/domain.test.ts` (5 tests) — `@poornima.org` exact matching & rejection
  - `src/lib/auth/__tests__/roles.test.ts` (4 tests) — role validation & strict route isolation
  - `src/components/ui/__tests__/primitives.test.tsx` (4 tests) — UI primitives & `RoleShell`
  - `src/lib/queries/__tests__/student-helpers.test.ts` (10 tests) — deadline categorization, safe attachment transformation (no storage key leakage), input validation, completion summary, data assembly
  - `src/app/api/attachments/[id]/signed-url/__tests__/route.test.ts` (5 tests) — UUID validation, 401/403/404 authorization guards, 60s signed URL generation, `Cache-Control: no-store, private` header enforcement
  - `src/app/student/__tests__/actions.test.ts` (4 tests) — input validation, `@poornima.org` & student-only role enforcement, `student_task_progress` insert without touching `submissions`, path revalidation
  - `src/components/attachments/__tests__/attachment-viewer.test.tsx` (4 tests) — loading state, PDF preview + links, image rendering, error & retry flow
  - `src/components/student/__tests__/student-components.test.tsx` (5 tests) — `TaskProgressControl` optimistic updates & error rollback, `AssignmentsBoard` filters & empty state, `SubmissionsBoard` read-only marks/remarks & empty state
- `npm run build` (`next build`): **Passed** (all 14 routes + dynamic `/student/*` & `/api/attachments/[id]/signed-url` + middleware built cleanly)

### Stage 3 Verification
- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors)
- `npm test` (`vitest run`): **Passed** — 12 test files, 68 tests passing (41 Stage 1–2 tests + 27 new Stage 3 tests):
  - `src/lib/queries/__tests__/teacher-helpers.test.ts` (8 tests) — filename sanitization, MIME/10 MB validation, RLS storage path builder, multi-section assignment/lab validation, `0 <= marks <= max_marks` bounds, bulk verification validation, safe attachment stripping, roster sorting
  - `src/app/api/teacher/attachments/__tests__/route.test.ts` (7 tests) — 401/403/400 auth & role & MIME guards, private storage upload + metadata insert + storage cleanup on DB failure, DELETE cleanup, `Cache-Control: no-store, private` on all responses
  - `src/app/teacher/__tests__/actions.test.ts` (6 tests) — multi-section `createAssignment`, unauthorized section rejection, `verifyStudentSubmission` marks bounds & insert, `bulkVerifySubmissions` cross-section student guard & mixed update/insert + path revalidation
  - `src/components/teacher/__tests__/teacher-components.test.tsx` (6 tests) — `SubmissionsVerifier` bulk selection & apply, inline marks validation, error state, `AttachmentManager` list & delete, `AssignmentsManager` empty state & multi-section creation
- `npm run build` (`next build`): **Passed** (all 19 routes including `/teacher`, `/teacher/assignments`, `/teacher/labs`, `/teacher/submissions`, `/api/teacher/attachments`, `/api/teacher/attachments/[id]` + middleware built cleanly)

### Stage 4 Verification
- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors)
- `npm test` (`vitest run`): **Passed** — 15 test files, 85 tests passing (68 Stage 1–3 tests + 17 new Stage 4 tests):
  - `src/lib/queries/__tests__/admin-helpers.test.ts` (7 tests) — semester/section/subject validation, anti-self-lockout & student-only section rules, bulk student assignment validation, same-semester & duplicate teacher mapping compatibility, dataset assemblers & overview KPIs
  - `src/app/admin/__tests__/actions.test.ts` (7 tests) — non-admin rejection, self-demotion/self-deactivation rejection, active semester switching, dependent-record safe semester deletion, section/subject CRUD, bulk student section assignment, multi-section teacher mapping with duplicate skipping & path revalidation
  - `src/components/admin/__tests__/admin-components.test.tsx` (3 tests) — `AcademicsManager` tab switching & semester creation, `UsersDirectory` self-lockout UI guard & bulk student section assignment, `MappingsManager` unmapped gap pre-fill & multi-section assignment
- `npm run build` (`next build`): **Passed** (all 22 routes including `/admin`, `/admin/academics`, `/admin/users`, `/admin/mappings` + middleware built cleanly)

---

## 8. Exact Next Steps for Stage 5 (Polish, Installable PWA, Analytics & CSV Export)

1. **Installable PWA with Strict Cache Isolation**:
   - Add Web App Manifest (`src/app/manifest.ts` or `public/manifest.webmanifest`), app icons, and a service worker that caches ONLY static shell/UI assets while strictly excluding `/api/*`, `/auth/*`, signed URLs, private attachments, and authenticated SSR responses (`Cache-Control: no-store, private`).
2. **Deadline/Completion Analytics & CSV Export**:
   - Add faculty and admin completion/submission analytics views (section-wise and subject-wise progress, overdue/due-soon breakdowns).
   - Add authenticated CSV export of verified marks and submission statuses for assigned faculty and admins (with proper CSV formula-injection escaping).
3. **Mobile UX & Accessibility Polish**:
   - Refine keyboard navigation, focus management, ARIA announcements, touch targets, and responsive table/card ergonomics across Student, Faculty, and Admin portals.
4. **Stage 5 Tests & Continuity**:
   - Add Vitest tests for PWA cache-exclusion rules, analytics aggregations, CSV export sanitization, and updated UI components; update `CONTEXT.md`.
