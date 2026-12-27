-- ============================================================================
-- StudentHub (PIET Jaipur) — Phase 2 Security Remediation Migration
-- Migration: 20260101000003_security_remediation.sql
--
-- Remediates:
--   1. Prevent cascading deletion of historical academic records (ON DELETE RESTRICT)
--   2. Database-level marks integrity (<= max_marks, verifier metadata, section check)
--   3. Database-level admin self-lockout & last-active-admin protection (UPDATE + DELETE)
--   4. Attachment metadata & private storage path consistency + safe UUID RLS helper
--   5. Transactional semester switching with single-active partial unique index
--   6. Privacy-preserving aggregate completion-progress RPCs for faculty
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Safe UUID Parsing Helper (prevents uncaught cast exceptions in RLS)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.safe_parse_uuid(input_text text)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT CASE
    WHEN input_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN input_text::uuid
    ELSE NULL
  END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Prevent Cascading Deletion of Historical Academic Records
--    Convert destructive ON DELETE CASCADE foreign keys on academic records
--    to ON DELETE RESTRICT so historical submissions, progress, coursework,
--    and attachments can never be silently wiped out.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  fk_spec record;
  existing_con_name text;
BEGIN
  FOR fk_spec IN
    SELECT * FROM (VALUES
      ('public', 'profiles',                 'id',                'auth.users',            'id'),
      ('public', 'teacher_subject_sections', 'subject_id',        'public.subjects',       'id'),
      ('public', 'teacher_subject_sections', 'section_id',        'public.sections',       'id'),
      ('public', 'assignments',              'subject_id',        'public.subjects',       'id'),
      ('public', 'assignments',              'section_id',        'public.sections',       'id'),
      ('public', 'lab_experiments',          'subject_id',        'public.subjects',       'id'),
      ('public', 'lab_experiments',          'section_id',        'public.sections',       'id'),
      ('public', 'attachments',              'assignment_id',     'public.assignments',    'id'),
      ('public', 'attachments',              'lab_experiment_id', 'public.lab_experiments','id'),
      ('public', 'attachments',              'section_id',        'public.sections',       'id'),
      ('public', 'attachments',              'subject_id',        'public.subjects',       'id'),
      ('public', 'student_task_progress',    'student_id',        'public.profiles',       'id'),
      ('public', 'student_task_progress',    'assignment_id',     'public.assignments',    'id'),
      ('public', 'student_task_progress',    'lab_experiment_id', 'public.lab_experiments','id'),
      ('public', 'submissions',              'student_id',        'public.profiles',       'id'),
      ('public', 'submissions',              'assignment_id',     'public.assignments',    'id'),
      ('public', 'submissions',              'lab_experiment_id', 'public.lab_experiments','id')
    ) AS t(tbl_schema, tbl_name, col_name, ref_table, ref_col)
  LOOP
    SELECT c.conname INTO existing_con_name
    FROM pg_constraint c
    JOIN pg_class rel ON rel.oid = c.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY(c.conkey)
    WHERE c.contype = 'f'
      AND nsp.nspname = fk_spec.tbl_schema
      AND rel.relname = fk_spec.tbl_name
      AND att.attname = fk_spec.col_name
      AND array_length(c.conkey, 1) = 1
    LIMIT 1;

    IF existing_con_name IS NOT NULL THEN
      EXECUTE format(
        'ALTER TABLE %I.%I DROP CONSTRAINT %I',
        fk_spec.tbl_schema,
        fk_spec.tbl_name,
        existing_con_name
      );
    END IF;

    EXECUTE format(
      'ALTER TABLE %I.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %s(%I) ON DELETE RESTRICT',
      fk_spec.tbl_schema,
      fk_spec.tbl_name,
      fk_spec.tbl_name || '_' || fk_spec.col_name || '_fkey',
      fk_spec.col_name,
      fk_spec.ref_table,
      fk_spec.ref_col
    );
  END LOOP;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. Database-Level Marks Integrity & Verifier Metadata Consistency
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_submission_marks_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent_max_marks numeric(5, 2);
  parent_section_id uuid;
  student_role public.app_role;
  student_section_id uuid;
BEGIN
  IF NEW.assignment_id IS NOT NULL THEN
    SELECT a.max_marks, a.section_id
      INTO parent_max_marks, parent_section_id
    FROM public.assignments a
    WHERE a.id = NEW.assignment_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced assignment does not exist.'
        USING ERRCODE = 'foreign_key_violation';
    END IF;
  ELSIF NEW.lab_experiment_id IS NOT NULL THEN
    SELECT l.max_marks, l.section_id
      INTO parent_max_marks, parent_section_id
    FROM public.lab_experiments l
    WHERE l.id = NEW.lab_experiment_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced lab experiment does not exist.'
        USING ERRCODE = 'foreign_key_violation';
    END IF;
  ELSE
    RAISE EXCEPTION 'Submission must reference either an assignment or a lab experiment.'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Verify student role and section membership on insert or when target/student changes
  -- (Preserves ability to keep historical submissions intact after student section rollover.)
  IF TG_OP = 'INSERT'
     OR NEW.student_id IS DISTINCT FROM OLD.student_id
     OR NEW.assignment_id IS DISTINCT FROM OLD.assignment_id
     OR NEW.lab_experiment_id IS DISTINCT FROM OLD.lab_experiment_id THEN
    SELECT p.role, p.section_id
      INTO student_role, student_section_id
    FROM public.profiles p
    WHERE p.id = NEW.student_id;

    IF student_role IS DISTINCT FROM 'student' THEN
      RAISE EXCEPTION 'Submissions may only belong to student accounts.'
        USING ERRCODE = 'check_violation';
    END IF;

    IF student_section_id IS DISTINCT FROM parent_section_id THEN
      RAISE EXCEPTION 'Student section does not match coursework section.'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  -- Enforce marks bounds against parent max_marks
  IF NEW.marks IS NOT NULL THEN
    IF NEW.marks < 0 OR NEW.marks > 999.99 THEN
      RAISE EXCEPTION 'Marks (%) must be between 0 and 999.99.', NEW.marks
        USING ERRCODE = 'check_violation';
    END IF;

    IF parent_max_marks IS NOT NULL AND NEW.marks > parent_max_marks THEN
      RAISE EXCEPTION 'Marks (%) cannot exceed maximum marks (%).', NEW.marks, parent_max_marks
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  -- Keep verifier audit fields consistent with status
  IF NEW.status IN ('verified', 'needs_revision', 'rejected') THEN
    IF NEW.verified_at IS NULL THEN
      NEW.verified_at := now();
    END IF;
    IF NEW.verified_by IS NULL AND auth.uid() IS NOT NULL THEN
      NEW.verified_by := auth.uid();
    END IF;
  ELSE
    NEW.verified_by := NULL;
    NEW.verified_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_submissions_enforce_marks_integrity ON public.submissions;
CREATE TRIGGER trg_submissions_enforce_marks_integrity
  BEFORE INSERT OR UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_submission_marks_integrity();

CREATE OR REPLACE FUNCTION public.prevent_assignment_max_marks_below_existing()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  max_existing_marks numeric(5, 2);
BEGIN
  IF NEW.max_marks IS NOT NULL AND NEW.max_marks IS DISTINCT FROM OLD.max_marks THEN
    SELECT MAX(s.marks) INTO max_existing_marks
    FROM public.submissions s
    WHERE s.assignment_id = NEW.id
      AND s.marks IS NOT NULL;

    IF max_existing_marks IS NOT NULL AND NEW.max_marks < max_existing_marks THEN
      RAISE EXCEPTION 'Cannot lower max_marks to % because an existing submission has % marks.',
        NEW.max_marks, max_existing_marks
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assignments_max_marks_bounds ON public.assignments;
CREATE TRIGGER trg_assignments_max_marks_bounds
  BEFORE UPDATE OF max_marks ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_assignment_max_marks_below_existing();

CREATE OR REPLACE FUNCTION public.prevent_lab_max_marks_below_existing()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  max_existing_marks numeric(5, 2);
BEGIN
  IF NEW.max_marks IS NOT NULL AND NEW.max_marks IS DISTINCT FROM OLD.max_marks THEN
    SELECT MAX(s.marks) INTO max_existing_marks
    FROM public.submissions s
    WHERE s.lab_experiment_id = NEW.id
      AND s.marks IS NOT NULL;

    IF max_existing_marks IS NOT NULL AND NEW.max_marks < max_existing_marks THEN
      RAISE EXCEPTION 'Cannot lower max_marks to % because an existing submission has % marks.',
        NEW.max_marks, max_existing_marks
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_labs_max_marks_bounds ON public.lab_experiments;
CREATE TRIGGER trg_labs_max_marks_bounds
  BEFORE UPDATE OF max_marks ON public.lab_experiments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_lab_max_marks_below_existing();

-- ----------------------------------------------------------------------------
-- 3. Database-Level Admin Self-Lockout & Last-Active-Admin Protection
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id uuid;
  actor_role public.app_role;
  other_active_admins integer;
BEGIN
  actor_id := auth.uid();

  -- Allow trusted server-side service_role or direct postgres migrations/seeds
  -- while still blocking deactivation/demotion of the last active admin if attempted via service_role.
  IF actor_id IS NULL OR auth.role() = 'service_role' THEN
    IF OLD.role = 'admin' AND OLD.is_active = true
       AND (NEW.role <> 'admin' OR NEW.is_active = false)
       AND auth.role() = 'service_role' THEN
      SELECT COUNT(*) INTO other_active_admins
      FROM public.profiles p
      WHERE p.role = 'admin' AND p.is_active = true AND p.id <> OLD.id;

      IF other_active_admins = 0 THEN
        RAISE EXCEPTION 'Cannot demote or deactivate the last active administrator account.'
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  SELECT p.role INTO actor_role
  FROM public.profiles p
  WHERE p.id = actor_id AND p.is_active = true;

  IF actor_role = 'admin' THEN
    -- Self-lockout guard enforced at the database layer
    IF NEW.id = actor_id AND (NEW.role <> 'admin' OR NEW.is_active = false) THEN
      RAISE EXCEPTION 'Self-lockout protection: administrators cannot demote or deactivate their own account.'
        USING ERRCODE = 'insufficient_privilege';
    END IF;

    -- Last-active-admin guard (serialized under advisory lock)
    IF OLD.role = 'admin' AND OLD.is_active = true
       AND (NEW.role <> 'admin' OR NEW.is_active = false) THEN
      PERFORM pg_advisory_xact_lock(918273645);
      SELECT COUNT(*) INTO other_active_admins
      FROM public.profiles p
      WHERE p.role = 'admin' AND p.is_active = true AND p.id <> OLD.id;

      IF other_active_admins = 0 THEN
        RAISE EXCEPTION 'Cannot demote or deactivate the last active administrator account.'
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;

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

CREATE OR REPLACE FUNCTION public.prevent_admin_lockout_on_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id uuid;
  other_active_admins integer;
BEGIN
  actor_id := auth.uid();

  IF actor_id IS NOT NULL AND OLD.id = actor_id THEN
    RAISE EXCEPTION 'Self-lockout protection: administrators cannot delete their own account.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF OLD.role = 'admin' AND OLD.is_active = true
     AND (actor_id IS NOT NULL OR auth.role() = 'service_role') THEN
    PERFORM pg_advisory_xact_lock(918273645);
    SELECT COUNT(*) INTO other_active_admins
    FROM public.profiles p
    WHERE p.role = 'admin' AND p.is_active = true AND p.id <> OLD.id;

    IF other_active_admins = 0 THEN
      RAISE EXCEPTION 'Cannot delete the last active administrator account.'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_admin_delete_lockout ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_admin_delete_lockout
  BEFORE DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_admin_lockout_on_delete();

-- ----------------------------------------------------------------------------
-- 4. Attachment Metadata & Storage Path Consistency + Hardened Storage RLS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_attachment_consistency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent_section_id uuid;
  parent_subject_id uuid;
  expected_prefix text;
BEGIN
  IF NEW.storage_bucket <> 'academic-materials' THEN
    RAISE EXCEPTION 'Attachment storage bucket must be academic-materials.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.storage_path LIKE '%..%'
     OR NEW.storage_path LIKE '%\%'
     OR NEW.storage_path LIKE '/%'
     OR NEW.storage_path LIKE '%/' THEN
    RAISE EXCEPTION 'Attachment storage path contains forbidden characters or traversal segments.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.assignment_id IS NOT NULL THEN
    SELECT a.section_id, a.subject_id
      INTO parent_section_id, parent_subject_id
    FROM public.assignments a
    WHERE a.id = NEW.assignment_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced assignment for attachment does not exist.'
        USING ERRCODE = 'foreign_key_violation';
    END IF;

    expected_prefix := 'sections/' || parent_section_id::text
      || '/subjects/' || parent_subject_id::text
      || '/assignments/' || NEW.assignment_id::text || '/';
  ELSIF NEW.lab_experiment_id IS NOT NULL THEN
    SELECT l.section_id, l.subject_id
      INTO parent_section_id, parent_subject_id
    FROM public.lab_experiments l
    WHERE l.id = NEW.lab_experiment_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced lab experiment for attachment does not exist.'
        USING ERRCODE = 'foreign_key_violation';
    END IF;

    expected_prefix := 'sections/' || parent_section_id::text
      || '/subjects/' || parent_subject_id::text
      || '/labs/' || NEW.lab_experiment_id::text || '/';
  ELSE
    RAISE EXCEPTION 'Attachment must reference either an assignment or a lab experiment.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.section_id IS DISTINCT FROM parent_section_id
     OR NEW.subject_id IS DISTINCT FROM parent_subject_id THEN
    RAISE EXCEPTION 'Attachment section/subject metadata must match its parent coursework.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF left(NEW.storage_path, char_length(expected_prefix)) <> expected_prefix
     OR char_length(NEW.storage_path) <= char_length(expected_prefix) THEN
    RAISE EXCEPTION 'Attachment storage_path must start with canonical prefix %.', expected_prefix
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attachments_enforce_consistency ON public.attachments;
CREATE TRIGGER trg_attachments_enforce_consistency
  BEFORE INSERT OR UPDATE ON public.attachments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_attachment_consistency();

-- Replace storage.objects policies with safe UUID parsing & explicit is_published check
DROP POLICY IF EXISTS storage_academic_materials_select ON storage.objects;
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
              AND (
                (att.assignment_id IS NOT NULL AND EXISTS (
                  SELECT 1 FROM public.assignments a
                  WHERE a.id = att.assignment_id
                    AND a.is_published = true
                    AND a.section_id = public.current_user_section_id()
                ))
                OR
                (att.lab_experiment_id IS NOT NULL AND EXISTS (
                  SELECT 1 FROM public.lab_experiments l
                  WHERE l.id = att.lab_experiment_id
                    AND l.is_published = true
                    AND l.section_id = public.current_user_section_id()
                ))
              )
            )
          )
      )
    )
  );

DROP POLICY IF EXISTS storage_academic_materials_insert ON storage.objects;
CREATE POLICY storage_academic_materials_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'academic-materials'
    AND public.has_valid_poornima_session()
    AND name NOT LIKE '%..%'
    AND name NOT LIKE '%\%'
    AND (storage.foldername(name))[1] = 'sections'
    AND (storage.foldername(name))[3] = 'subjects'
    AND (storage.foldername(name))[5] IN ('assignments', 'labs')
    AND public.safe_parse_uuid((storage.foldername(name))[2]) IS NOT NULL
    AND public.safe_parse_uuid((storage.foldername(name))[4]) IS NOT NULL
    AND public.safe_parse_uuid((storage.foldername(name))[6]) IS NOT NULL
    AND (
      public.is_admin()
      OR public.is_teacher_for(
        public.safe_parse_uuid((storage.foldername(name))[4]),
        public.safe_parse_uuid((storage.foldername(name))[2])
      )
    )
    AND (
      ((storage.foldername(name))[5] = 'assignments' AND EXISTS (
        SELECT 1 FROM public.assignments a
        WHERE a.id = public.safe_parse_uuid((storage.foldername(name))[6])
          AND a.section_id = public.safe_parse_uuid((storage.foldername(name))[2])
          AND a.subject_id = public.safe_parse_uuid((storage.foldername(name))[4])
      ))
      OR
      ((storage.foldername(name))[5] = 'labs' AND EXISTS (
        SELECT 1 FROM public.lab_experiments l
        WHERE l.id = public.safe_parse_uuid((storage.foldername(name))[6])
          AND l.section_id = public.safe_parse_uuid((storage.foldername(name))[2])
          AND l.subject_id = public.safe_parse_uuid((storage.foldername(name))[4])
      ))
    )
  );

DROP POLICY IF EXISTS storage_academic_materials_update ON storage.objects;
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
        AND public.safe_parse_uuid((storage.foldername(name))[2]) IS NOT NULL
        AND public.safe_parse_uuid((storage.foldername(name))[4]) IS NOT NULL
        AND public.is_teacher_for(
          public.safe_parse_uuid((storage.foldername(name))[4]),
          public.safe_parse_uuid((storage.foldername(name))[2])
        )
      )
    )
  )
  WITH CHECK (
    bucket_id = 'academic-materials'
    AND public.has_valid_poornima_session()
    AND name NOT LIKE '%..%'
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] = 'sections'
        AND (storage.foldername(name))[3] = 'subjects'
        AND public.safe_parse_uuid((storage.foldername(name))[2]) IS NOT NULL
        AND public.safe_parse_uuid((storage.foldername(name))[4]) IS NOT NULL
        AND public.is_teacher_for(
          public.safe_parse_uuid((storage.foldername(name))[4]),
          public.safe_parse_uuid((storage.foldername(name))[2])
        )
      )
    )
  );

DROP POLICY IF EXISTS storage_academic_materials_delete ON storage.objects;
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
        AND public.safe_parse_uuid((storage.foldername(name))[2]) IS NOT NULL
        AND public.safe_parse_uuid((storage.foldername(name))[4]) IS NOT NULL
        AND public.is_teacher_for(
          public.safe_parse_uuid((storage.foldername(name))[4]),
          public.safe_parse_uuid((storage.foldername(name))[2])
        )
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 5. Transactional Semester Switching & Single Active Semester Constraint
-- ----------------------------------------------------------------------------

-- Normalize defensively in case more than one row was ever active before this migration
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY updated_at DESC, created_at DESC) AS rn
  FROM public.semesters
  WHERE is_active = true
)
UPDATE public.semesters s
SET is_active = false
FROM ranked r
WHERE s.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_semesters_single_active
  ON public.semesters (is_active)
  WHERE is_active = true;

CREATE OR REPLACE FUNCTION public.set_active_semester_atomic(p_semester_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only active administrator accounts can switch the active semester.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  PERFORM pg_advisory_xact_lock(734219801);

  IF NOT EXISTS (SELECT 1 FROM public.semesters WHERE id = p_semester_id) THEN
    RAISE EXCEPTION 'Semester not found.'
      USING ERRCODE = 'no_data_found';
  END IF;

  UPDATE public.semesters
  SET is_active = false
  WHERE is_active = true AND id <> p_semester_id;

  UPDATE public.semesters
  SET is_active = true
  WHERE id = p_semester_id;

  RETURN p_semester_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_semester_atomic(
  p_academic_year text,
  p_year_of_study smallint,
  p_semester_number smallint,
  p_name text,
  p_is_active boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only active administrator accounts can create semesters.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  PERFORM pg_advisory_xact_lock(734219801);

  IF p_is_active THEN
    UPDATE public.semesters
    SET is_active = false
    WHERE is_active = true;
  END IF;

  INSERT INTO public.semesters (
    academic_year,
    year_of_study,
    semester_number,
    name,
    is_active
  )
  VALUES (
    p_academic_year,
    p_year_of_study,
    p_semester_number,
    p_name,
    p_is_active
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_semester_atomic(
  p_id uuid,
  p_academic_year text,
  p_year_of_study smallint,
  p_semester_number smallint,
  p_name text,
  p_is_active boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only active administrator accounts can update semesters.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  PERFORM pg_advisory_xact_lock(734219801);

  IF NOT EXISTS (SELECT 1 FROM public.semesters WHERE id = p_id) THEN
    RAISE EXCEPTION 'Semester not found.'
      USING ERRCODE = 'no_data_found';
  END IF;

  IF p_is_active THEN
    UPDATE public.semesters
    SET is_active = false
    WHERE is_active = true AND id <> p_id;
  END IF;

  UPDATE public.semesters
  SET
    academic_year = p_academic_year,
    year_of_study = p_year_of_study,
    semester_number = p_semester_number,
    name = p_name,
    is_active = p_is_active
  WHERE id = p_id;

  RETURN p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_active_semester_atomic(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_semester_atomic(text, smallint, smallint, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_semester_atomic(uuid, text, smallint, smallint, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_active_semester_atomic(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_semester_atomic(text, smallint, smallint, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_semester_atomic(uuid, text, smallint, smallint, text, boolean) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Privacy-Preserving Teacher Completion-Progress Summary RPC
--    Never exposes individual student personal_notes or self-check statuses
--    to teachers; returns strictly aggregated section counts.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_teacher_progress_summary(
  p_target_type text,
  p_target_id uuid
)
RETURNS TABLE (
  total_students integer,
  completed_count integer,
  in_progress_count integer,
  not_started_count integer,
  completion_rate numeric(5, 2)
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subject_id uuid;
  v_section_id uuid;
  v_total integer;
  v_completed integer;
  v_in_progress integer;
BEGIN
  IF NOT public.has_valid_poornima_session() THEN
    RAISE EXCEPTION 'Institutional @poornima.org session required.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_target_type = 'assignment' THEN
    SELECT a.subject_id, a.section_id
      INTO v_subject_id, v_section_id
    FROM public.assignments a
    WHERE a.id = p_target_id;
  ELSIF p_target_type = 'lab_experiment' THEN
    SELECT l.subject_id, l.section_id
      INTO v_subject_id, v_section_id
    FROM public.lab_experiments l
    WHERE l.id = p_target_id;
  ELSE
    RAISE EXCEPTION 'target_type must be assignment or lab_experiment.'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  IF v_subject_id IS NULL OR v_section_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT (public.is_admin() OR public.is_teacher_for(v_subject_id, v_section_id)) THEN
    RAISE EXCEPTION 'Insufficient privileges to view completion progress for this section.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT
    COUNT(*)::integer,
    COUNT(*) FILTER (WHERE stp.status = 'completed')::integer,
    COUNT(*) FILTER (WHERE stp.status = 'in_progress')::integer
  INTO v_total, v_completed, v_in_progress
  FROM public.profiles p
  LEFT JOIN public.student_task_progress stp
    ON stp.student_id = p.id
   AND (
     (p_target_type = 'assignment' AND stp.assignment_id = p_target_id)
     OR (p_target_type = 'lab_experiment' AND stp.lab_experiment_id = p_target_id)
   )
  WHERE p.role = 'student'
    AND p.is_active = true
    AND p.section_id = v_section_id;

  RETURN QUERY
  SELECT
    v_total,
    v_completed,
    v_in_progress,
    GREATEST(v_total - v_completed - v_in_progress, 0)::integer,
    CASE
      WHEN v_total > 0 THEN round((v_completed::numeric / v_total::numeric) * 100, 2)
      ELSE 0::numeric(5, 2)
    END;
END;
$$;

REVOKE ALL ON FUNCTION public.get_teacher_progress_summary(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_teacher_progress_summary(text, uuid) TO authenticated;
