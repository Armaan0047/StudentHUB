# StudentHub — PIET Jaipur Production Deployment Guide & Operational Runbook

This guide covers provisioning Supabase, configuring Google OAuth restricted to `@poornima.org`, bootstrapping the first institutional Administrator safely, deploying to Vercel, and running post-deployment security verification checks.

> **Important Security & Privacy Rules**
> - **Never** run `supabase/seed.sql` in a production database. It contains synthetic development accounts and sample coursework for local/staging environments only.
> - **Never** commit real secrets, `.env.local`, or real PIET student/faculty PII to Git.
> - **Never** prefix `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_` or expose it to browser/client code.

---

## 1. Provision Supabase & Apply SQL Migrations

1. Create a new Supabase project in the region closest to Jaipur (e.g., **South Asia / Mumbai `ap-south-1`**).
2. Wait for the PostgreSQL database to initialize, then open **SQL Editor** (or use the Supabase CLI `supabase db push` against your linked project).
3. Apply the two production migrations **in exact order**:
   1. `supabase/migrations/20260101000001_initial_schema.sql`
      - Creates the 10 core tables (`semesters`, `sections`, `subjects`, `profiles`, `teacher_subject_sections`, `assignments`, `lab_experiments`, `attachments`, `student_task_progress`, `submissions`).
      - Installs the `@poornima.org` `BEFORE INSERT OR UPDATE` trigger on `auth.users` (`trg_auth_users_enforce_poornima`), the default-`student` profile provisioning trigger (`trg_auth_users_handle_new_user`), and the anti-privilege-escalation trigger on `public.profiles` (`trg_profiles_prevent_escalation`).
   2. `supabase/migrations/20260101000002_rls_and_storage.sql`
      - Enables Row Level Security (`ENABLE ROW LEVEL SECURITY`) on all 10 tables.
      - Creates the private storage bucket `academic-materials` (`public = false`, 10 MB limit, PDF/JPEG/PNG/WebP only) and `storage.objects` RLS policies.
4. *(Staging / Local Dev ONLY — NEVER Production)*:
   - You may optionally run `supabase/seed.sql` in a disposable staging or local database to seed the 4 B.Tech 2nd-year sections (`Section A — CS`, `Section B — CS`, `Section C — CS`, `Section D — CS(R)`), sample subjects, and synthetic `@poornima.org` test accounts.
   - **Do NOT run `supabase/seed.sql` in production.** Instead, create real semesters, sections, and subjects through the Admin portal (`/admin/academics`) after bootstrapping the first Admin.

---

## 2. Configure Google OAuth (`@poornima.org`)

StudentHub enforces `@poornima.org` at **four independent layers**:
1. Google OAuth `hd=poornima.org` hosted-domain hint (UX convenience)
2. Server-side check in `src/app/auth/callback/route.ts` (signs out and rejects non-`@poornima.org` accounts)
3. Server-side check in `src/middleware.ts` on every request
4. PostgreSQL `BEFORE INSERT OR UPDATE` trigger on `auth.users` + `CHECK (public.is_poornima_email(email))` on `public.profiles` + `has_valid_poornima_session()` in RLS

### A. Google Cloud Console Setup
1. In Google Cloud Console, select or create your institutional project and open **APIs & Services → OAuth consent screen**.
   - If using Google Workspace for `poornima.org`, choose **Internal** (recommended, restricts sign-in to `@poornima.org` at Google's IdP level). If External, complete verification as required.
   - Add authorized domain(s): `poornima.org` and your Supabase/Vercel domain(s).
2. Open **APIs & Services → Credentials → Create Credentials → OAuth client ID** (**Web application**).
3. Add **Authorized JavaScript origins**:
   - Production: `https://<your-production-domain>`
   - Local dev (optional): `http://localhost:3000`
4. Add **Authorized redirect URIs**:
   - `https://<your-project-ref>.supabase.co/auth/v1/callback`
5. Save the **Client ID** and **Client Secret**.

### B. Supabase Authentication Setup
1. In the Supabase Dashboard, go to **Authentication → Providers → Google**.
2. Enable the Google provider and paste the Google **Client ID** and **Client Secret**.
3. Go to **Authentication → URL Configuration**:
   - **Site URL**: `https://<your-production-domain>`
   - **Redirect URLs**:
     - `https://<your-production-domain>/auth/callback`
     - `http://localhost:3000/auth/callback` *(for local development only; remove or keep restricted as needed)*

---

## 3. Bootstrap the First Institutional Admin Account

By design, `handle_new_user()` always assigns `role = 'student'` to new sign-ins, and `prevent_profile_privilege_escalation()` blocks any authenticated user from promoting themselves to `teacher` or `admin`.

To promote the first institutional administrator safely:
1. Have the designated PIET administrator sign in once via `/login` using their official `@poornima.org` Google account. This creates their `auth.users` and `public.profiles` row as `student`.
2. In the **Supabase Dashboard → SQL Editor** (which runs as the privileged `postgres` role where `auth.uid() IS NULL`), run:

```sql
-- Replace with the real institutional administrator's @poornima.org email
UPDATE public.profiles
SET
  role = 'admin',
  section_id = NULL,
  is_active = true
WHERE email = 'admin.coordinator@poornima.org';
```

3. Verify the update:

```sql
SELECT id, email, full_name, role, is_active
FROM public.profiles
WHERE email = 'admin.coordinator@poornima.org';
```

4. Have the administrator sign out and sign back in; they will now be routed to `/admin`.
5. From `/admin`, the administrator can configure:
   - **Academics (`/admin/academics`)**: Active semester, the 4 B.Tech 2nd-year sections (`Section A — CS`, `Section B — CS`, `Section C — CS`, `Section D — CS(R)`), and subjects.
   - **Users (`/admin/users`)**: Promote faculty accounts to `teacher`, assign students to their section (single or bulk), and activate/deactivate accounts (self-demotion and self-deactivation are blocked by anti-self-lockout guards).
   - **Mappings (`/admin/mappings`)**: Map each faculty member to their assigned `(subject, section)` pairs in `teacher_subject_sections`.

---

## 4. Deploy to Vercel

1. Import the `Armaan0047/StudentHUB` repository into Vercel (Framework Preset: **Next.js**).
2. Configure the exact environment variables from `.env.example` under **Project Settings → Environment Variables**:

| Variable | Visibility | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public | `https://<your-production-domain>` |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | `https://<your-project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase Project Settings → API → `anon` / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only (Secret)** | Supabase Project Settings → API → `service_role` key |

3. Double-check:
   - `SUPABASE_SERVICE_ROLE_KEY` is **NOT** prefixed with `NEXT_PUBLIC_`.
   - `NEXT_PUBLIC_APP_URL` matches the production HTTPS origin configured in Supabase Redirect URLs.
4. Trigger a production deployment and confirm the build passes cleanly (`next build`).

---

## 5. Post-Deployment Verification Checklist

Run every check below before announcing StudentHub to students or faculty:

- [ ] **1. `@poornima.org` Domain Rejection Test**
  - Attempt to sign in at `/login` with a personal `@gmail.com` or external account.
  - Confirm the user is rejected (blocked by Google Internal consent screen, `/auth/callback`, and/or `trg_auth_users_enforce_poornima`) and redirected to `/login?error=invalid_domain` with no active session.
- [ ] **2. Role Isolation Check**
  - Sign in as a `student` and navigate directly to `/teacher` and `/admin` → must redirect to `/unauthorized?expected=...&home=%2Fstudent`.
  - Sign in as a `teacher` and navigate directly to `/admin` and `/student` → must redirect to `/unauthorized`.
  - Sign in as an `admin` and navigate directly to `/student` and `/teacher` → must redirect to `/unauthorized`.
- [ ] **3. Private Storage & Signed-URL Verification**
  - Upload a PDF/image attachment as an assigned `teacher` in `/teacher/assignments`.
  - Inspect network responses: verify no raw `storage_path` or `storage_bucket` is returned in page HTML or JSON payloads.
  - Click **View** as a `student` in the same section: confirm `/api/attachments/<id>/signed-url` returns HTTP `200` with `Cache-Control: no-store, private` and a 60-second signed URL.
  - Attempt to request `/api/attachments/<id>/signed-url` as a `student` in a different section or while signed out → must return `404` or `401`.
  - Verify the Supabase Storage bucket `academic-materials` shows **Private** (`public = false`) in the Supabase Dashboard.
- [ ] **4. PWA Installability & Service Worker Cache Audit (Chrome DevTools)**
  - Open **DevTools → Application → Manifest** and confirm `StudentHub — PIET Jaipur` manifest and all icons load with zero errors.
  - Open **DevTools → Application → Service Workers** and confirm `/sw.js` is active and served with `Cache-Control: no-cache, no-store, must-revalidate`.
  - Browse `/student`, `/student/assignments`, view an attachment, and then inspect **DevTools → Application → Cache Storage → `studenthub-static-v1`**:
    - Confirm ONLY static shell assets (`/_next/static/*`, `/icons/*`, `/manifest.webmanifest`, `/offline`, `/favicon.ico`) exist.
    - Confirm **ZERO** entries for `/api/*`, `/auth/*`, `/student*`, `/teacher*`, `/admin*`, or any `*.supabase.co` URL.
  - Sign out and verify Cache Storage is cleared cleanly.
  - Toggle **Offline** in DevTools Network tab and navigate to `/student` → confirm the static `/offline` fallback renders cleanly without exposing any cached student data.
- [ ] **5. Verified Marks CSV Export Check**
  - From `/teacher/submissions`, click **Export CSV** for an assignment or lab experiment.
  - Confirm response headers include `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment`, and `Cache-Control: no-store, private`.
  - Confirm any remarks beginning with `=`, `+`, `-`, or `@` are safely prefixed with `'` to prevent spreadsheet formula injection.

---

## 6. Operational Runbook

### Semester Rollover
1. In `/admin/academics`, create the new semester (e.g., `2026-27`, Semester 5) and mark it active (or activate it via **Set Active** once sections and subjects are ready).
2. Create the sections and subjects for the new semester.
3. Map faculty in `/admin/mappings` for each new `(subject, section)` pair.
4. Reassign students to their new sections in `/admin/users` using bulk section assignment.

### Revoking User Access
1. In `/admin/users`, set the user's status to **Inactive** (`is_active = false`).
2. `src/middleware.ts`, `requireRoleContext()`, all Server Actions, API routes, and PostgreSQL RLS (`has_valid_poornima_session()`) immediately deny access on the next request and sign the user out.

### Incident Response (Suspected Key Exposure)
1. Rotate `SUPABASE_SERVICE_ROLE_KEY` immediately in **Supabase Dashboard → Project Settings → API**.
2. Update `SUPABASE_SERVICE_ROLE_KEY` in Vercel Environment Variables and redeploy.
3. Audit `public.profiles` for unexpected `admin` or `teacher` roles via SQL Editor.
