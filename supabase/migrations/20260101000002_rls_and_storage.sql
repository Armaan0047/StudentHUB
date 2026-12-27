-- ============================================================================
-- StudentHub (PIET Jaipur) — Stage 1 Row Level Security & Private Storage
-- Migration: 20260101000002_rls_and_storage.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Security Helper Functions (SECURITY DEFINER with pinned search_path)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.has_valid_poornima_session()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true
      AND public.is_poornima_email(p.email)
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.is_active = true
    AND public.is_poornima_email(p.email);
$$;

CREATE OR REPLACE FUNCTION public.current_user_section_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.section_id
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.is_active = true
    AND public.is_poornima_email(p.email);
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_for(p_subject_id uuid, p_section_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teacher_subject_sections tss
    WHERE tss.teacher_id = auth.uid()
      AND tss.subject_id = p_subject_id
      AND tss.section_id = p_section_id
  )
  AND public.current_user_role() = 'teacher';
$$;

-- ----------------------------------------------------------------------------
-- 2. Enable Row Level Security on All Tables
-- ----------------------------------------------------------------------------

ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_subject_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_task_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. Academic Metadata Policies (semesters, sections, subjects)
-- ----------------------------------------------------------------------------

CREATE POLICY semesters_select_authenticated
  ON public.semesters FOR SELECT
  TO authenticated
  USING (public.has_valid_poornima_session());

CREATE POLICY semesters_admin_manage
  ON public.semesters FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY sections_select_authenticated
  ON public.sections FOR SELECT
  TO authenticated
  USING (public.has_valid_poornima_session());

CREATE POLICY sections_admin_manage
  ON public.sections FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY subjects_select_authenticated
  ON public.subjects FOR SELECT
  TO authenticated
  USING (public.has_valid_poornima_session());

CREATE POLICY subjects_admin_manage
  ON public.subjects FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. Profiles Policies
-- ----------------------------------------------------------------------------

CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    AND public.has_valid_poornima_session()
  );

CREATE POLICY profiles_select_teacher_assigned_students
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'teacher'
    AND role = 'student'
    AND EXISTS (
      SELECT 1
      FROM public.teacher_subject_sections tss
      WHERE tss.teacher_id = auth.uid()
        AND tss.section_id = profiles.section_id
    )
  );

CREATE POLICY profiles_update_own_safe_fields
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    id = auth.uid()
    AND public.has_valid_poornima_session()
  )
  WITH CHECK (
    id = auth.uid()
    AND role = public.current_user_role()
    AND public.is_poornima_email(email)
  );

CREATE POLICY profiles_admin_manage
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. Teacher Subject-Section Mapping Policies
-- ----------------------------------------------------------------------------

CREATE POLICY tss_select_teacher_own
  ON public.teacher_subject_sections FOR SELECT
  TO authenticated
  USING (
    public.has_valid_poornima_session()
    AND teacher_id = auth.uid()
  );

CREATE POLICY tss_select_student_own_section
  ON public.teacher_subject_sections FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'student'
    AND section_id = public.current_user_section_id()
  );

CREATE POLICY tss_admin_manage
  ON public.teacher_subject_sections FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 6. Assignments Policies
-- ----------------------------------------------------------------------------

CREATE POLICY assignments_student_select_section
  ON public.assignments FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'student'
    AND is_published = true
    AND section_id = public.current_user_section_id()
  );

CREATE POLICY assignments_teacher_manage_assigned
  ON public.assignments FOR ALL
  TO authenticated
  USING (public.is_teacher_for(subject_id, section_id))
  WITH CHECK (
    public.is_teacher_for(subject_id, section_id)
    AND created_by = auth.uid()
  );

CREATE POLICY assignments_admin_manage
  ON public.assignments FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 7. Lab Experiments Policies
-- ----------------------------------------------------------------------------

CREATE POLICY labs_student_select_section
  ON public.lab_experiments FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'student'
    AND is_published = true
    AND section_id = public.current_user_section_id()
  );

CREATE POLICY labs_teacher_manage_assigned
  ON public.lab_experiments FOR ALL
  TO authenticated
  USING (public.is_teacher_for(subject_id, section_id))
  WITH CHECK (
    public.is_teacher_for(subject_id, section_id)
    AND created_by = auth.uid()
  );

CREATE POLICY labs_admin_manage
  ON public.lab_experiments FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 8. Attachments Metadata Policies
-- ----------------------------------------------------------------------------

CREATE POLICY attachments_student_select_section
  ON public.attachments FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'student'
    AND section_id = public.current_user_section_id()
    AND (
      (assignment_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.assignments a
        WHERE a.id = attachments.assignment_id
          AND a.is_published = true
          AND a.section_id = public.current_user_section_id()
      ))
      OR
      (lab_experiment_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.lab_experiments l
        WHERE l.id = attachments.lab_experiment_id
          AND l.is_published = true
          AND l.section_id = public.current_user_section_id()
      ))
    )
  );

CREATE POLICY attachments_teacher_manage_assigned
  ON public.attachments FOR ALL
  TO authenticated
  USING (public.is_teacher_for(subject_id, section_id))
  WITH CHECK (
    public.is_teacher_for(subject_id, section_id)
    AND uploaded_by = auth.uid()
  );

CREATE POLICY attachments_admin_manage
  ON public.attachments FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 9. Student Personal Task Progress Policies
-- ----------------------------------------------------------------------------

CREATE POLICY progress_student_manage_own
  ON public.student_task_progress FOR ALL
  TO authenticated
  USING (
    public.current_user_role() = 'student'
    AND student_id = auth.uid()
  )
  WITH CHECK (
    public.current_user_role() = 'student'
    AND student_id = auth.uid()
    AND (
      (assignment_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.assignments a
        WHERE a.id = student_task_progress.assignment_id
          AND a.is_published = true
          AND a.section_id = public.current_user_section_id()
      ))
      OR
      (lab_experiment_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.lab_experiments l
        WHERE l.id = student_task_progress.lab_experiment_id
          AND l.is_published = true
          AND l.section_id = public.current_user_section_id()
      ))
    )
  );

CREATE POLICY progress_admin_select
  ON public.student_task_progress FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 10. Teacher-Verified Submissions Policies
-- Students can ONLY read their own verified status/marks/remarks.
-- ----------------------------------------------------------------------------

CREATE POLICY submissions_student_select_own
  ON public.submissions FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'student'
    AND student_id = auth.uid()
  );

CREATE POLICY submissions_teacher_manage_assigned
  ON public.submissions FOR ALL
  TO authenticated
  USING (
    (assignment_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = submissions.assignment_id
        AND public.is_teacher_for(a.subject_id, a.section_id)
    ))
    OR
    (lab_experiment_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.lab_experiments l
      WHERE l.id = submissions.lab_experiment_id
        AND public.is_teacher_for(l.subject_id, l.section_id)
    ))
  )
  WITH CHECK (
    (assignment_id IS NOT NULL AND EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.profiles s ON s.id = submissions.student_id
      WHERE a.id = submissions.assignment_id
        AND s.role = 'student'
        AND s.section_id = a.section_id
        AND public.is_teacher_for(a.subject_id, a.section_id)
    ))
    OR
    (lab_experiment_id IS NOT NULL AND EXISTS (
      SELECT 1
      FROM public.lab_experiments l
      JOIN public.profiles s ON s.id = submissions.student_id
      WHERE l.id = submissions.lab_experiment_id
        AND s.role = 'student'
        AND s.section_id = l.section_id
        AND public.is_teacher_for(l.subject_id, l.section_id)
    ))
  );

CREATE POLICY submissions_admin_manage
  ON public.submissions FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 11. Private Supabase Storage Bucket & RLS Policies (academic-materials)
-- Path convention: sections/<section_id>/subjects/<subject_id>/<kind>/<item_id>/<filename>
-- ----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'academic-materials',
  'academic-materials',
  false,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Authorized read (for generating/verifying signed URLs)
CREATE POLICY storage_academic_materials_select
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'academic-materials'
    AND public.has_valid_poornima_session()
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1
        FROM public.attachments att
        WHERE att.storage_bucket = 'academic-materials'
          AND att.storage_path = storage.objects.name
          AND (
            public.is_teacher_for(att.subject_id, att.section_id)
            OR (
              public.current_user_role() = 'student'
              AND att.section_id = public.current_user_section_id()
            )
          )
      )
    )
  );

-- Teachers (assigned to section+subject in path) and Admins may upload
CREATE POLICY storage_academic_materials_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'academic-materials'
    AND public.has_valid_poornima_session()
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] = 'sections'
        AND (storage.foldername(name))[3] = 'subjects'
        AND public.is_teacher_for(
          ((storage.foldername(name))[4])::uuid,
          ((storage.foldername(name))[2])::uuid
        )
      )
    )
  );

CREATE POLICY storage_academic_materials_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'academic-materials'
    AND public.has_valid_poornima_session()
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] = 'sections'
        AND (storage.foldername(name))[3] = 'subjects'
        AND public.is_teacher_for(
          ((storage.foldername(name))[4])::uuid,
          ((storage.foldername(name))[2])::uuid
        )
      )
    )
  );

CREATE POLICY storage_academic_materials_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'academic-materials'
    AND public.has_valid_poornima_session()
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] = 'sections'
        AND (storage.foldername(name))[3] = 'subjects'
        AND public.is_teacher_for(
          ((storage.foldername(name))[4])::uuid,
          ((storage.foldername(name))[2])::uuid
        )
      )
    )
  );
