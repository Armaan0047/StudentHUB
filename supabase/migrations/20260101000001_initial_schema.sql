-- ============================================================================
-- StudentHub (PIET Jaipur) — Stage 1 Initial Database Schema
-- Migration: 20260101000001_initial_schema.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Domain & Enum Types
-- ----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('student', 'teacher', 'admin');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'subject_type') THEN
    CREATE TYPE public.subject_type AS ENUM ('theory', 'lab', 'both');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'progress_status') THEN
    CREATE TYPE public.progress_status AS ENUM ('not_started', 'in_progress', 'completed');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'submission_status') THEN
    CREATE TYPE public.submission_status AS ENUM (
      'pending',
      'submitted',
      'verified',
      'needs_revision',
      'rejected'
    );
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. Defense-in-Depth Domain Validation Function
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_poornima_email(input_email text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT lower(trim(input_email)) ~ '^[^@\s]+@poornima\.org$';
$$;

COMMENT ON FUNCTION public.is_poornima_email(text) IS
  'Strictly enforces that an email address belongs to the @poornima.org institutional domain.';

-- ----------------------------------------------------------------------------
-- 3. Core Academic Structure Tables
-- ----------------------------------------------------------------------------

CREATE TABLE public.semesters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year text NOT NULL CHECK (academic_year ~ '^[0-9]{4}-[0-9]{2}$'),
  year_of_study smallint NOT NULL CHECK (year_of_study BETWEEN 1 AND 4),
  semester_number smallint NOT NULL CHECK (semester_number BETWEEN 1 AND 8),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (academic_year, semester_number)
);

CREATE TABLE public.sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (char_length(trim(code)) BETWEEN 1 AND 10),
  branch text NOT NULL CHECK (char_length(trim(branch)) BETWEEN 1 AND 30),
  display_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (semester_id, code)
);

CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (char_length(trim(code)) BETWEEN 2 AND 20),
  name text NOT NULL,
  subject_type public.subject_type NOT NULL DEFAULT 'theory',
  credits numeric(3, 1) NOT NULL DEFAULT 3.0 CHECK (credits >= 0 AND credits <= 10),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (semester_id, code)
);

-- ----------------------------------------------------------------------------
-- 4. User Profiles & Teacher Subject-Section Mappings
-- ----------------------------------------------------------------------------

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE CHECK (public.is_poornima_email(email)),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 1),
  role public.app_role NOT NULL DEFAULT 'student',
  roll_number text UNIQUE,
  section_id uuid REFERENCES public.sections(id) ON DELETE SET NULL,
  department text NOT NULL DEFAULT 'Computer Science & Engineering',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_roll_number_format CHECK (
    roll_number IS NULL OR char_length(trim(roll_number)) BETWEEN 4 AND 32
  )
);

CREATE TABLE public.teacher_subject_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, subject_id, section_id)
);

-- ----------------------------------------------------------------------------
-- 5. Academic Content: Assignments, Lab Experiments & Private Attachments
-- ----------------------------------------------------------------------------

CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  description text,
  instructions text,
  due_at timestamptz,
  max_marks numeric(5, 2) CHECK (max_marks IS NULL OR max_marks >= 0),
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.lab_experiments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  experiment_number smallint NOT NULL CHECK (experiment_number > 0),
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  aim text,
  instructions text,
  due_at timestamptz,
  max_marks numeric(5, 2) CHECK (max_marks IS NULL OR max_marks >= 0),
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subject_id, section_id, experiment_number)
);

CREATE TABLE public.attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_bucket text NOT NULL DEFAULT 'academic-materials' CHECK (storage_bucket = 'academic-materials'),
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text NOT NULL CHECK (
    mime_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
  ),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assignment_id uuid REFERENCES public.assignments(id) ON DELETE CASCADE,
  lab_experiment_id uuid REFERENCES public.lab_experiments(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attachments_single_parent CHECK (
    (assignment_id IS NOT NULL AND lab_experiment_id IS NULL)
    OR (assignment_id IS NULL AND lab_experiment_id IS NOT NULL)
  )
);

-- ----------------------------------------------------------------------------
-- 6. Student Personal Tracking vs. Teacher-Verified Submissions
-- ----------------------------------------------------------------------------

CREATE TABLE public.student_task_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assignment_id uuid REFERENCES public.assignments(id) ON DELETE CASCADE,
  lab_experiment_id uuid REFERENCES public.lab_experiments(id) ON DELETE CASCADE,
  status public.progress_status NOT NULL DEFAULT 'not_started',
  personal_notes text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progress_single_parent CHECK (
    (assignment_id IS NOT NULL AND lab_experiment_id IS NULL)
    OR (assignment_id IS NULL AND lab_experiment_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX idx_progress_student_assignment
  ON public.student_task_progress (student_id, assignment_id)
  WHERE assignment_id IS NOT NULL;

CREATE UNIQUE INDEX idx_progress_student_lab
  ON public.student_task_progress (student_id, lab_experiment_id)
  WHERE lab_experiment_id IS NOT NULL;

CREATE TABLE public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assignment_id uuid REFERENCES public.assignments(id) ON DELETE CASCADE,
  lab_experiment_id uuid REFERENCES public.lab_experiments(id) ON DELETE CASCADE,
  status public.submission_status NOT NULL DEFAULT 'pending',
  marks numeric(5, 2) CHECK (marks IS NULL OR marks >= 0),
  faculty_remarks text,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT submissions_single_parent CHECK (
    (assignment_id IS NOT NULL AND lab_experiment_id IS NULL)
    OR (assignment_id IS NULL AND lab_experiment_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX idx_submissions_student_assignment
  ON public.submissions (student_id, assignment_id)
  WHERE assignment_id IS NOT NULL;

CREATE UNIQUE INDEX idx_submissions_student_lab
  ON public.submissions (student_id, lab_experiment_id)
  WHERE lab_experiment_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 7. Performance Indexes
-- ----------------------------------------------------------------------------

CREATE INDEX idx_sections_semester ON public.sections(semester_id);
CREATE INDEX idx_subjects_semester ON public.subjects(semester_id);
CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_section ON public.profiles(section_id);
CREATE INDEX idx_tss_teacher ON public.teacher_subject_sections(teacher_id);
CREATE INDEX idx_tss_subject_section ON public.teacher_subject_sections(subject_id, section_id);
CREATE INDEX idx_assignments_section_due ON public.assignments(section_id, due_at);
CREATE INDEX idx_assignments_subject_section ON public.assignments(subject_id, section_id);
CREATE INDEX idx_labs_section_due ON public.lab_experiments(section_id, due_at);
CREATE INDEX idx_labs_subject_section ON public.lab_experiments(subject_id, section_id);
CREATE INDEX idx_attachments_assignment ON public.attachments(assignment_id) WHERE assignment_id IS NOT NULL;
CREATE INDEX idx_attachments_lab ON public.attachments(lab_experiment_id) WHERE lab_experiment_id IS NOT NULL;
CREATE INDEX idx_attachments_section_subject ON public.attachments(section_id, subject_id);
CREATE INDEX idx_submissions_student ON public.submissions(student_id);
CREATE INDEX idx_submissions_assignment ON public.submissions(assignment_id) WHERE assignment_id IS NOT NULL;
CREATE INDEX idx_submissions_lab ON public.submissions(lab_experiment_id) WHERE lab_experiment_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 8. Triggers: Timestamps, @poornima.org Enforcement & Role Escalation Guard
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_semesters_updated_at
  BEFORE UPDATE ON public.semesters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_sections_updated_at
  BEFORE UPDATE ON public.sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_assignments_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_lab_experiments_updated_at
  BEFORE UPDATE ON public.lab_experiments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_student_task_progress_updated_at
  BEFORE UPDATE ON public.student_task_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Reject non-@poornima.org users at the auth.users database layer (defense-in-depth)
CREATE OR REPLACE FUNCTION public.enforce_poornima_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email IS NULL OR NOT public.is_poornima_email(NEW.email) THEN
    RAISE EXCEPTION 'Only @poornima.org institutional email addresses are permitted.'
      USING ERRCODE = 'check_violation';
  END IF;
  NEW.email := lower(trim(NEW.email));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auth_users_enforce_poornima ON auth.users;
CREATE TRIGGER trg_auth_users_enforce_poornima
  BEFORE INSERT OR UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.enforce_poornima_auth_user();

-- Automatically provision a 'student' profile for new @poornima.org users
-- Never trusts user_metadata for role assignment.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  derived_name text;
BEGIN
  derived_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(lower(trim(NEW.email)), '@', 1)
  );

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (NEW.id, lower(trim(NEW.email)), derived_name, 'student')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auth_users_handle_new_user ON auth.users;
CREATE TRIGGER trg_auth_users_handle_new_user
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent users from self-assigning or escalating their own role, email, section, or active status
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_role public.app_role;
BEGIN
  -- Allow server-side service_role or direct postgres migrations/seeds
  IF auth.uid() IS NULL OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  SELECT p.role INTO actor_role
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = true;

  IF actor_role = 'admin' THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.section_id IS DISTINCT FROM OLD.section_id
     OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    RAISE EXCEPTION 'Insufficient privileges to modify role, email, section, or account status.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_prevent_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();
