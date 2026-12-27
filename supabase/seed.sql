-- ============================================================================
-- StudentHub (PIET Jaipur) — Synthetic Development Seed Data
-- File: supabase/seed.sql
--
-- IMPORTANT: All identities, names, roll numbers, and emails below are 100%
-- synthetic placeholders for local/staging development. Zero real PIET
-- student or faculty PII is stored in this repository.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Semesters (Configurable — B.Tech 2nd Year Semesters 3 & 4)
-- ----------------------------------------------------------------------------

INSERT INTO public.semesters (id, academic_year, year_of_study, semester_number, name, is_active)
VALUES
  ('10000000-0000-4000-8000-000000000003', '2025-26', 2, 3, 'B.Tech 2nd Year — Semester 3', false),
  ('10000000-0000-4000-8000-000000000004', '2025-26', 2, 4, 'B.Tech 2nd Year — Semester 4', true)
ON CONFLICT (academic_year, semester_number) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Sections — EXACTLY 4 Sections for Active B.Tech 2nd Year (Semester 4)
--    Section A — CS
--    Section B — CS
--    Section C — CS
--    Section D — CS(R)
-- ----------------------------------------------------------------------------

INSERT INTO public.sections (id, semester_id, code, branch, display_name, is_active)
VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'A', 'CS',    'Section A — CS',    true),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'B', 'CS',    'Section B — CS',    true),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004', 'C', 'CS',    'Section C — CS',    true),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', 'D', 'CS(R)', 'Section D — CS(R)', true)
ON CONFLICT (semester_id, code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Subjects (B.Tech 2nd Year Semester 4 — Theory & Lab Components)
-- ----------------------------------------------------------------------------

INSERT INTO public.subjects (id, semester_id, code, name, subject_type, credits, is_active)
VALUES
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', '4CS2-01', 'Discrete Mathematics Structure',       'theory', 3.0, true),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', '4CS4-05', 'Database Management System',           'both',   4.0, true),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004', '4CS4-06', 'Theory of Computation',                'theory', 3.0, true),
  ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', '4CS4-07', 'Data Communication & Computer Networks','both',  4.0, true),
  ('30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000004', '4CS4-21', 'Database Management System Lab',       'lab',    1.5, true),
  ('30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000004', '4CS4-22', 'Network Programming Lab',              'lab',    1.5, true)
ON CONFLICT (semester_id, code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Synthetic Auth Users & Profiles (@poornima.org)
-- ----------------------------------------------------------------------------

INSERT INTO auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
VALUES
  (
    '40000000-0000-4000-8000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin.synth@poornima.org',
    crypt('SyntheticDevPass!2026', gen_salt('bf')),
    now(),
    '{"provider":"google","providers":["google"]}',
    '{"full_name":"Synthetic Admin Coordinator"}',
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000011',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'faculty.synth1@poornima.org',
    crypt('SyntheticDevPass!2026', gen_salt('bf')),
    now(),
    '{"provider":"google","providers":["google"]}',
    '{"full_name":"Dr. Synthetic Faculty One"}',
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000012',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'faculty.synth2@poornima.org',
    crypt('SyntheticDevPass!2026', gen_salt('bf')),
    now(),
    '{"provider":"google","providers":["google"]}',
    '{"full_name":"Prof. Synthetic Faculty Two"}',
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000101',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'student.synth.a01@poornima.org',
    crypt('SyntheticDevPass!2026', gen_salt('bf')),
    now(),
    '{"provider":"google","providers":["google"]}',
    '{"full_name":"Synthetic Student A01"}',
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000102',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'student.synth.b01@poornima.org',
    crypt('SyntheticDevPass!2026', gen_salt('bf')),
    now(),
    '{"provider":"google","providers":["google"]}',
    '{"full_name":"Synthetic Student B01"}',
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000103',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'student.synth.c01@poornima.org',
    crypt('SyntheticDevPass!2026', gen_salt('bf')),
    now(),
    '{"provider":"google","providers":["google"]}',
    '{"full_name":"Synthetic Student C01"}',
    now(),
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000104',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'student.synth.d01@poornima.org',
    crypt('SyntheticDevPass!2026', gen_salt('bf')),
    now(),
    '{"provider":"google","providers":["google"]}',
    '{"full_name":"Synthetic Student D01"}',
    now(),
    now()
  )
ON CONFLICT (id) DO NOTHING;

-- Assign synthetic roles, roll numbers, and sections (service/postgres context)
UPDATE public.profiles
SET role = 'admin', full_name = 'Synthetic Admin Coordinator'
WHERE id = '40000000-0000-4000-8000-000000000001';

UPDATE public.profiles
SET role = 'teacher', full_name = 'Dr. Synthetic Faculty One'
WHERE id = '40000000-0000-4000-8000-000000000011';

UPDATE public.profiles
SET role = 'teacher', full_name = 'Prof. Synthetic Faculty Two'
WHERE id = '40000000-0000-4000-8000-000000000012';

UPDATE public.profiles
SET role = 'student', roll_number = 'SYNTH24CSA001', section_id = '20000000-0000-4000-8000-000000000001'
WHERE id = '40000000-0000-4000-8000-000000000101';

UPDATE public.profiles
SET role = 'student', roll_number = 'SYNTH24CSB001', section_id = '20000000-0000-4000-8000-000000000002'
WHERE id = '40000000-0000-4000-8000-000000000102';

UPDATE public.profiles
SET role = 'student', roll_number = 'SYNTH24CSC001', section_id = '20000000-0000-4000-8000-000000000003'
WHERE id = '40000000-0000-4000-8000-000000000103';

UPDATE public.profiles
SET role = 'student', roll_number = 'SYNTH24CSRD001', section_id = '20000000-0000-4000-8000-000000000004'
WHERE id = '40000000-0000-4000-8000-000000000104';

-- ----------------------------------------------------------------------------
-- 5. Teacher Subject-Section Mappings
-- ----------------------------------------------------------------------------

INSERT INTO public.teacher_subject_sections (teacher_id, subject_id, section_id)
VALUES
  -- Faculty One teaches DBMS & DBMS Lab for Section A and Section B
  ('40000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002'),
  -- Faculty Two teaches Computer Networks & Network Lab for Section C and Section D (CS(R))
  ('40000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000003'),
  ('40000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000004')
ON CONFLICT (teacher_id, subject_id, section_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. Synthetic Assignments & Lab Experiments
-- ----------------------------------------------------------------------------

INSERT INTO public.assignments (
  id, subject_id, section_id, created_by, title, description, instructions, due_at, max_marks, is_published
)
VALUES
  (
    '50000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000011',
    'Assignment 1: ER Modeling & Normalization (1NF to BCNF)',
    'Design an Entity-Relationship diagram for an academic library system and normalize the schema up to BCNF.',
    'Submit handwritten solutions on A4 sheets during the tutorial slot. Attach ER diagram cleanly drawn with cardinality notations.',
    now() + interval '7 days',
    20.00,
    true
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000004',
    '20000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000012',
    'Assignment 1: OSI Model & IPv4 Subnetting',
    'Compare OSI and TCP/IP layers and solve five Classless Inter-Domain Routing (CIDR) subnetting problems.',
    'Show step-by-step binary mask calculations and network/broadcast address derivation.',
    now() + interval '10 days',
    20.00,
    true
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lab_experiments (
  id, subject_id, section_id, created_by, experiment_number, title, aim, instructions, due_at, max_marks, is_published
)
VALUES
  (
    '60000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000005',
    '20000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000011',
    1,
    'SQL DDL, Constraints & Relational Joins',
    'Create normalized relational tables with primary/foreign keys and execute inner, left, and aggregate SQL queries.',
    'Record SQL queries and sample outputs in the lab manual for faculty verification during the next lab session.',
    now() + interval '5 days',
    10.00,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000006',
    '20000000-0000-4000-8000-000000000004',
    '40000000-0000-4000-8000-000000000012',
    1,
    'TCP Client-Server Socket Echo Program',
    'Implement a basic TCP echo server and client and verify packet exchange on localhost.',
    'Bring source code printout and observed terminal transcript in your lab file.',
    now() + interval '8 days',
    10.00,
    true
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. Synthetic Attachment Metadata, Personal Progress & Teacher Submissions
-- ----------------------------------------------------------------------------

INSERT INTO public.attachments (
  id, storage_bucket, storage_path, file_name, mime_type, size_bytes,
  uploaded_by, assignment_id, lab_experiment_id, section_id, subject_id
)
VALUES
  (
    '70000000-0000-4000-8000-000000000001',
    'academic-materials',
    'sections/20000000-0000-4000-8000-000000000001/subjects/30000000-0000-4000-8000-000000000002/assignments/50000000-0000-4000-8000-000000000001/er-normalization-sheet.pdf',
    'er-normalization-sheet.pdf',
    'application/pdf',
    245760,
    '40000000-0000-4000-8000-000000000011',
    '50000000-0000-4000-8000-000000000001',
    NULL,
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000002'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.student_task_progress (
  student_id, assignment_id, status, personal_notes
)
VALUES
  (
    '40000000-0000-4000-8000-000000000101',
    '50000000-0000-4000-8000-000000000001',
    'in_progress',
    'Completed ER diagram draft; working on BCNF decomposition.'
  )
ON CONFLICT DO NOTHING;

INSERT INTO public.submissions (
  student_id, lab_experiment_id, status, marks, faculty_remarks, verified_by, verified_at
)
VALUES
  (
    '40000000-0000-4000-8000-000000000101',
    '60000000-0000-4000-8000-000000000001',
    'verified',
    9.50,
    'Clean DDL schema and accurate join queries verified in lab.',
    '40000000-0000-4000-8000-000000000011',
    now()
  )
ON CONFLICT DO NOTHING;
