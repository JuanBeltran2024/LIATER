-- ====================================================================
-- ESQUEMA OFICIAL DE BASE DE DATOS - PLATAFORMA LIATER UNAL (Supabase PostgreSQL)
-- ====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Usuarios (users_profile)
CREATE TABLE IF NOT EXISTS public.users_profile (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  full_name character varying NOT NULL,
  email character varying NOT NULL UNIQUE,
  role character varying NOT NULL CHECK (role::text = ANY (ARRAY['student'::character varying, 'teacher'::character varying, 'admin'::character varying]::text[])),
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  is_active boolean DEFAULT true,
  auth_user_id uuid UNIQUE,
  profession text,
  institution text,
  bio text,
  phone text,
  country text,
  CONSTRAINT users_profile_pkey PRIMARY KEY (id),
  CONSTRAINT users_profile_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES auth.users(id)
);

-- 2. Perfiles de Profesores (teacher_profiles)
CREATE TABLE IF NOT EXISTS public.teacher_profiles (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  user_id uuid,
  name character varying NOT NULL,
  bio text,
  area character varying,
  photo_url text,
  linkedin_url text,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT teacher_profiles_pkey PRIMARY KEY (id),
  CONSTRAINT teacher_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users_profile(id)
);

-- 3. Programas Académicos (diploma_programs)
CREATE TABLE IF NOT EXISTS public.diploma_programs (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  title character varying NOT NULL,
  description text,
  start_date date,
  end_date date,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  program_type text DEFAULT 'diplomado'::text,
  image_url text,
  is_published boolean DEFAULT true,
  status character varying DEFAULT 'published'::character varying CHECK (status::text = ANY (ARRAY['draft'::character varying, 'published'::character varying, 'upcoming'::character varying, 'completed'::character varying]::text[])),
  enrollment_start_date timestamp with time zone,
  enrollment_end_date timestamp with time zone,
  meet_url text,
  whatsapp_group_id text,
  CONSTRAINT diploma_programs_pkey PRIMARY KEY (id)
);

-- 4. Módulos (modules)
CREATE TABLE IF NOT EXISTS public.modules (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  program_id uuid NOT NULL,
  title character varying NOT NULL,
  description text,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT modules_pkey PRIMARY KEY (id),
  CONSTRAINT modules_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id)
);

-- 5. Subtemas (subtopics)
CREATE TABLE IF NOT EXISTS public.subtopics (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  module_id uuid NOT NULL,
  program_id uuid,
  title character varying NOT NULL,
  description text,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT subtopics_pkey PRIMARY KEY (id),
  CONSTRAINT subtopics_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.modules(id),
  CONSTRAINT subtopics_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id)
);

-- 6. Clases / Sesiones (class_sessions)
CREATE TABLE IF NOT EXISTS public.class_sessions (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  subtopic_id uuid NOT NULL,
  program_id uuid,
  teacher_id uuid,
  title character varying NOT NULL,
  description text,
  class_date timestamp with time zone,
  duration integer,
  video_url text,
  presentation_url text,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  drive_folder_id text,
  drive_sync_enabled boolean NOT NULL DEFAULT false,
  meet_url text,
  CONSTRAINT class_sessions_pkey PRIMARY KEY (id),
  CONSTRAINT class_sessions_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id),
  CONSTRAINT class_sessions_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id),
  CONSTRAINT class_sessions_subtopic_id_fkey FOREIGN KEY (subtopic_id) REFERENCES public.subtopics(id)
);

-- 7. Recursos (resources)
CREATE TABLE IF NOT EXISTS public.resources (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  class_id uuid,
  program_id uuid,
  title character varying NOT NULL,
  resource_type character varying NOT NULL CHECK (resource_type::text = ANY (ARRAY['presentation'::character varying, 'pdf'::character varying, 'link'::character varying, 'video'::character varying, 'file'::character varying]::text[])),
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  url text,
  provider text DEFAULT 'external'::text CHECK (provider = ANY (ARRAY['drive'::text, 'youtube'::text, 'supabase'::text, 'external'::text])),
  file_path text,
  is_visible boolean DEFAULT true,
  allow_download boolean NOT NULL DEFAULT false,
  CONSTRAINT resources_pkey PRIMARY KEY (id),
  CONSTRAINT resources_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.class_sessions(id),
  CONSTRAINT resources_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id)
);

-- 8. Anuncios (announcements)
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  program_id uuid,
  teacher_id uuid,
  title character varying NOT NULL,
  body text NOT NULL,
  tag character varying DEFAULT 'general'::character varying CHECK (tag::text = ANY (ARRAY['general'::character varying, 'urgent'::character varying, 'info'::character varying]::text[])),
  target_role character varying(20) DEFAULT 'all' CHECK (target_role::text = ANY (ARRAY['all'::character varying, 'student'::character varying, 'teacher'::character varying]::text[])),
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT announcements_pkey PRIMARY KEY (id),
  CONSTRAINT announcements_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id),
  CONSTRAINT announcements_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id)
);

-- 9. Inscripciones (enrollments)
CREATE TABLE IF NOT EXISTS public.enrollments (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  student_id uuid NOT NULL,
  program_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT enrollments_pkey PRIMARY KEY (id),
  CONSTRAINT enrollments_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id),
  CONSTRAINT enrollments_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users_profile(id)
);

-- 10. Tareas (assignments)
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  program_id uuid NOT NULL,
  title character varying NOT NULL,
  description text,
  due_date timestamp with time zone NOT NULL,
  is_published boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT assignments_pkey PRIMARY KEY (id),
  CONSTRAINT assignments_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id)
);

-- 11. Entregas de Tareas (assignment_submissions)
CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  assignment_id uuid NOT NULL,
  student_id uuid NOT NULL,
  file_url text,
  comments text,
  submitted_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  status character varying DEFAULT 'submitted'::character varying CHECK (status::text = ANY (ARRAY['submitted'::character varying, 'graded'::character varying, 'returned'::character varying]::text[])),
  CONSTRAINT assignment_submissions_pkey PRIMARY KEY (id),
  CONSTRAINT assignment_submissions_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.assignments(id),
  CONSTRAINT assignment_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users_profile(id)
);

-- 12. Quizzes / Cuestionarios (quizzes)
CREATE TABLE IF NOT EXISTS public.quizzes (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  program_id uuid NOT NULL,
  title character varying NOT NULL,
  description text,
  due_date timestamp with time zone NOT NULL,
  is_published boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT quizzes_pkey PRIMARY KEY (id),
  CONSTRAINT quizzes_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id)
);

-- 13. Entregas de Quizzes (quiz_submissions)
CREATE TABLE IF NOT EXISTS public.quiz_submissions (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  quiz_id uuid NOT NULL,
  student_id uuid NOT NULL,
  score numeric,
  completed_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT quiz_submissions_pkey PRIMARY KEY (id),
  CONSTRAINT quiz_submissions_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id),
  CONSTRAINT quiz_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users_profile(id)
);

-- 14. Dudas de Clase (class_doubts)
CREATE TABLE IF NOT EXISTS public.class_doubts (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  class_id uuid NOT NULL,
  module_id uuid,
  program_id uuid,
  student_id uuid NOT NULL,
  teacher_id uuid,
  subject character varying NOT NULL,
  description text NOT NULL,
  topic character varying,
  status character varying DEFAULT 'enviada'::character varying CHECK (status::text = ANY (ARRAY['enviada'::character varying, 'revisada'::character varying, 'atendida'::character varying, 'archivada'::character varying]::text[])),
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT class_doubts_pkey PRIMARY KEY (id),
  CONSTRAINT class_doubts_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.class_sessions(id),
  CONSTRAINT class_doubts_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.modules(id),
  CONSTRAINT class_doubts_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id),
  CONSTRAINT class_doubts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users_profile(id),
  CONSTRAINT class_doubts_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teacher_profiles(id)
);

-- 15. Actividades de Clase (class_activities)
CREATE TABLE IF NOT EXISTS public.class_activities (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  class_id uuid NOT NULL UNIQUE,
  title character varying NOT NULL,
  description text,
  available_from timestamp with time zone,
  due_date timestamp with time zone,
  is_published boolean DEFAULT false,
  is_mandatory boolean DEFAULT false,
  max_attempts integer DEFAULT 1,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT class_activities_pkey PRIMARY KEY (id),
  CONSTRAINT class_activities_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.class_sessions(id)
);

-- 16. Preguntas de Actividades (activity_questions)
CREATE TABLE IF NOT EXISTS public.activity_questions (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  activity_id uuid NOT NULL,
  text text NOT NULL,
  explanation text,
  source_bank_question_id uuid,
  question_type character varying NOT NULL CHECK (question_type::text = ANY (ARRAY['single_choice'::character varying, 'true_false'::character varying]::text[])),
  order_num integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT activity_questions_pkey PRIMARY KEY (id),
  CONSTRAINT activity_questions_activity_id_fkey FOREIGN KEY (activity_id) REFERENCES public.class_activities(id)
);

-- 17. Opciones de Pregunta (question_options)
CREATE TABLE IF NOT EXISTS public.question_options (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  question_id uuid NOT NULL,
  text text NOT NULL,
  order_num integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT question_options_pkey PRIMARY KEY (id),
  CONSTRAINT question_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.activity_questions(id)
);

-- 18. Respuestas Correctas de Pregunta (question_correct_answers)
CREATE TABLE IF NOT EXISTS public.question_correct_answers (
  question_id uuid NOT NULL,
  correct_option_id uuid NOT NULL,
  CONSTRAINT question_correct_answers_pkey PRIMARY KEY (question_id),
  CONSTRAINT question_correct_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.activity_questions(id),
  CONSTRAINT question_correct_answers_correct_option_id_fkey FOREIGN KEY (correct_option_id) REFERENCES public.question_options(id)
);

-- 19. Intentos de Actividad (activity_attempts)
CREATE TABLE IF NOT EXISTS public.activity_attempts (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  activity_id uuid NOT NULL,
  student_id uuid NOT NULL,
  completed_at timestamp with time zone,
  score numeric,
  started_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  status character varying DEFAULT 'in_progress'::character varying CHECK (status::text = ANY (ARRAY['in_progress'::character varying, 'completed'::character varying]::text[])),
  attempt_number integer NOT NULL DEFAULT 1,
  CONSTRAINT activity_attempts_pkey PRIMARY KEY (id),
  CONSTRAINT activity_attempts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users_profile(id),
  CONSTRAINT activity_attempts_activity_id_fkey FOREIGN KEY (activity_id) REFERENCES public.class_activities(id)
);

-- 20. Respuestas de Intento (attempt_answers)
CREATE TABLE IF NOT EXISTS public.attempt_answers (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  attempt_id uuid NOT NULL,
  question_id uuid NOT NULL,
  selected_option_id uuid NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT attempt_answers_pkey PRIMARY KEY (id),
  CONSTRAINT attempt_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.activity_questions(id),
  CONSTRAINT attempt_answers_selected_option_id_fkey FOREIGN KEY (selected_option_id) REFERENCES public.question_options(id),
  CONSTRAINT attempt_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.activity_attempts(id)
);

-- 24. Grupos de Trabajo por Programa (work_groups)
CREATE TABLE IF NOT EXISTS public.work_groups (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  program_id uuid NOT NULL,
  name character varying NOT NULL,
  project_topic character varying,
  description text,
  created_by uuid,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT work_groups_pkey PRIMARY KEY (id),
  CONSTRAINT work_groups_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id) ON DELETE CASCADE,
  CONSTRAINT work_groups_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users_profile(id) ON DELETE SET NULL
);

-- 25. Integrantes de Grupos de Trabajo (work_group_members)
CREATE TABLE IF NOT EXISTS public.work_group_members (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  group_id uuid NOT NULL,
  student_id uuid NOT NULL,
  assigned_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  assigned_by uuid,
  CONSTRAINT work_group_members_pkey PRIMARY KEY (id),
  CONSTRAINT work_group_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.work_groups(id) ON DELETE CASCADE,
  CONSTRAINT work_group_members_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users_profile(id) ON DELETE CASCADE,
  CONSTRAINT work_group_members_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.users_profile(id) ON DELETE SET NULL,
  CONSTRAINT work_group_members_group_student_unique UNIQUE (group_id, student_id)
);

-- 26. Materiales y Entregables de Grupos (work_group_materials)
CREATE TABLE IF NOT EXISTS public.work_group_materials (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  group_id uuid NOT NULL,
  uploaded_by uuid,
  title character varying NOT NULL,
  description text,
  material_type character varying NOT NULL DEFAULT 'file',
  url text NOT NULL,
  file_name text,
  file_size bigint,
  provider character varying DEFAULT 'external',
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT work_group_materials_pkey PRIMARY KEY (id),
  CONSTRAINT work_group_materials_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.work_groups(id) ON DELETE CASCADE,
  CONSTRAINT work_group_materials_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.users_profile(id) ON DELETE SET NULL
);

-- Índices de Rendimiento para Grupos
CREATE INDEX IF NOT EXISTS idx_work_groups_program_id ON public.work_groups(program_id);
CREATE INDEX IF NOT EXISTS idx_work_group_members_group_id ON public.work_group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_work_group_members_student_id ON public.work_group_members(student_id);
CREATE INDEX IF NOT EXISTS idx_work_group_materials_group_id ON public.work_group_materials(group_id);

-- RLS para Grupos de Trabajo
ALTER TABLE public.work_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_group_materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "work_groups_admin_all" ON public.work_groups;
DROP POLICY IF EXISTS "work_groups_auth_select" ON public.work_groups;
DROP POLICY IF EXISTS "work_groups_select" ON public.work_groups;

DROP POLICY IF EXISTS "work_group_members_admin_all" ON public.work_group_members;
DROP POLICY IF EXISTS "work_group_members_auth_select" ON public.work_group_members;
DROP POLICY IF EXISTS "work_group_members_select" ON public.work_group_members;

DROP POLICY IF EXISTS "work_group_materials_admin_all" ON public.work_group_materials;
DROP POLICY IF EXISTS "work_group_materials_auth_select" ON public.work_group_materials;
DROP POLICY IF EXISTS "work_group_materials_select" ON public.work_group_materials;
DROP POLICY IF EXISTS "work_group_materials_member_insert" ON public.work_group_materials;
DROP POLICY IF EXISTS "work_group_materials_owner_delete" ON public.work_group_materials;

CREATE POLICY "work_groups_admin_all" ON public.work_groups FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "work_groups_select" ON public.work_groups FOR SELECT USING (true);

CREATE POLICY "work_group_members_admin_all" ON public.work_group_members FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "work_group_members_select" ON public.work_group_members FOR SELECT USING (true);

CREATE POLICY "work_group_materials_admin_all" ON public.work_group_materials FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "work_group_materials_select" ON public.work_group_materials FOR SELECT USING (true);
CREATE POLICY "work_group_materials_member_insert" ON public.work_group_materials FOR INSERT TO authenticated WITH CHECK (public.is_admin() OR EXISTS (SELECT 1 FROM public.work_group_members wgm WHERE wgm.group_id = work_group_materials.group_id AND wgm.student_id = public.get_auth_profile_id()));
CREATE POLICY "work_group_materials_owner_delete" ON public.work_group_materials FOR DELETE TO authenticated USING (public.is_admin() OR uploaded_by = public.get_auth_profile_id());

-- Función RPC SECURITY DEFINER para lectura segura de perfiles de compañeros de grupo
CREATE OR REPLACE FUNCTION public.get_profiles_by_ids(p_user_ids uuid[])
RETURNS TABLE (
  id uuid,
  full_name character varying,
  email character varying,
  role character varying,
  phone text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT up.id, up.full_name, up.email, up.role, up.phone
  FROM public.users_profile up
  WHERE up.id = ANY(p_user_ids);
$$;

GRANT EXECUTE ON FUNCTION public.get_profiles_by_ids(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profiles_by_ids(uuid[]) TO anon;

-- Política RLS complementaria para users_profile
DROP POLICY IF EXISTS "users_profile_read_team_members" ON public.users_profile;
CREATE POLICY "users_profile_read_team_members"
ON public.users_profile FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR
  EXISTS (
    SELECT 1 FROM public.work_group_members wgm_peer
    JOIN public.work_group_members wgm_me ON wgm_me.group_id = wgm_peer.group_id
    WHERE wgm_peer.student_id = users_profile.id
      AND wgm_me.student_id = public.get_auth_profile_id()
  )
);

-- 27. Hilos del Foro (forum_threads)
CREATE TABLE IF NOT EXISTS public.forum_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid REFERENCES public.diploma_programs(id) ON DELETE CASCADE,
  class_id uuid REFERENCES public.class_sessions(id) ON DELETE SET NULL,
  author_id uuid NOT NULL REFERENCES public.users_profile(id) ON DELETE CASCADE,
  title character varying(200) NOT NULL,
  body text NOT NULL,
  category character varying(30) NOT NULL DEFAULT 'academic' CHECK (category IN ('academic', 'debate')),
  is_pinned boolean NOT NULL DEFAULT false,
  is_locked boolean NOT NULL DEFAULT false,
  is_resolved boolean NOT NULL DEFAULT false,
  views_count integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

-- 28. Posts del Foro (forum_posts)
CREATE TABLE IF NOT EXISTS public.forum_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.users_profile(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.forum_posts(id) ON DELETE CASCADE,
  body text NOT NULL,
  is_solution boolean NOT NULL DEFAULT false,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

-- 29. Reacciones a Posts (forum_reactions)
CREATE TABLE IF NOT EXISTS public.forum_reactions (
  post_id uuid NOT NULL REFERENCES public.forum_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users_profile(id) ON DELETE CASCADE,
  reaction_type character varying(20) NOT NULL DEFAULT 'useful',
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT forum_reactions_pkey PRIMARY KEY (post_id, user_id)
);

-- 30. Estado de Lectura del Foro (forum_read_status)
CREATE TABLE IF NOT EXISTS public.forum_read_status (
  user_id uuid NOT NULL REFERENCES public.users_profile(id) ON DELETE CASCADE,
  thread_id uuid NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  last_read_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT forum_read_status_pkey PRIMARY KEY (user_id, thread_id)
);

-- RLS y Políticas de Foro
ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_read_status ENABLE ROW LEVEL SECURITY;

CREATE POLICY "forum_threads_read"   ON public.forum_threads FOR SELECT TO authenticated USING (true);
CREATE POLICY "forum_threads_create" ON public.forum_threads FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "forum_threads_modify" ON public.forum_threads FOR UPDATE TO authenticated USING (true);
CREATE POLICY "forum_threads_remove" ON public.forum_threads FOR DELETE TO authenticated USING (true);

CREATE POLICY "forum_posts_read"   ON public.forum_posts FOR SELECT TO authenticated USING (true);
CREATE POLICY "forum_posts_create" ON public.forum_posts FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "forum_posts_modify" ON public.forum_posts FOR UPDATE TO authenticated USING (true);
CREATE POLICY "forum_posts_remove" ON public.forum_posts FOR DELETE TO authenticated USING (true);

CREATE POLICY "forum_reactions_all"   ON public.forum_reactions   FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "forum_read_status_all" ON public.forum_read_status FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- RLS y Políticas de Anuncios (announcements)
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "announcements_admin_all" ON public.announcements;
CREATE POLICY "announcements_admin_all"
  ON public.announcements FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "announcements_teacher_manage" ON public.announcements;
CREATE POLICY "announcements_teacher_manage"
  ON public.announcements FOR ALL TO authenticated
  USING (public.get_auth_user_role() = 'teacher' AND teacher_id IS NOT NULL AND teacher_id = public.get_auth_teacher_id())
  WITH CHECK (public.get_auth_user_role() = 'teacher' AND teacher_id IS NOT NULL AND teacher_id = public.get_auth_teacher_id());

DROP POLICY IF EXISTS "announcements_student_read" ON public.announcements;
CREATE POLICY "announcements_student_read"
  ON public.announcements FOR SELECT TO authenticated
  USING (
    public.get_auth_user_role() = 'student'
    AND (target_role IS NULL OR target_role = 'all' OR target_role = 'student')
    AND (program_id IS NULL OR public.is_student_enrolled_in_program(program_id))
  );

DROP POLICY IF EXISTS "announcements_teacher_read" ON public.announcements;
CREATE POLICY "announcements_teacher_read"
  ON public.announcements FOR SELECT TO authenticated
  USING (
    public.get_auth_user_role() = 'teacher'
    AND (target_role IS NULL OR target_role = 'all' OR target_role = 'teacher')
    AND (program_id IS NULL OR public.is_teacher_in_program(program_id))
  );

-- ========================================================================================
-- BIBLIOTECA / REPOSITORIO DE PREGUNTAS (Bancos Personales y Mesas Compartidas)
-- ========================================================================================

CREATE TABLE IF NOT EXISTS public.question_bank_folders (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  owner_id uuid NOT NULL,
  created_by uuid,
  name character varying(160) NOT NULL,
  description text,
  scope character varying(20) NOT NULL DEFAULT 'personal'::character varying
    CHECK (scope::text = ANY (ARRAY['personal'::character varying, 'shared'::character varying]::text[])),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT question_bank_folders_pkey PRIMARY KEY (id),
  CONSTRAINT question_bank_folders_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users_profile(id) ON DELETE CASCADE,
  CONSTRAINT question_bank_folders_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users_profile(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.question_bank_items (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  owner_id uuid NOT NULL,
  created_by uuid,
  folder_id uuid,
  scope character varying(20) NOT NULL DEFAULT 'personal'::character varying
    CHECK (scope::text = ANY (ARRAY['personal'::character varying, 'shared'::character varying]::text[])),
  question_type character varying(30) NOT NULL DEFAULT 'single_choice'::character varying
    CHECK (question_type::text = ANY (ARRAY['single_choice'::character varying, 'true_false'::character varying]::text[])),
  text text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  explanation text,
  difficulty character varying(20) NOT NULL DEFAULT 'intermediate'::character varying
    CHECK (difficulty::text = ANY (ARRAY['basic'::character varying, 'intermediate'::character varying, 'advanced'::character varying]::text[])),
  tags text[] NOT NULL DEFAULT '{}'::text[],
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT question_bank_items_pkey PRIMARY KEY (id),
  CONSTRAINT question_bank_items_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users_profile(id) ON DELETE CASCADE,
  CONSTRAINT question_bank_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users_profile(id) ON DELETE SET NULL,
  CONSTRAINT question_bank_items_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES public.question_bank_folders(id) ON DELETE SET NULL
);

-- ========================================================================================
-- SOLICITUDES DE ACCESO CON GOOGLE Y PERMISOS PRIVADOS DE GOOGLE DRIVE
-- ========================================================================================

CREATE TABLE IF NOT EXISTS public.access_requests (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  auth_user_id uuid NOT NULL UNIQUE,
  email character varying NOT NULL,
  full_name character varying NOT NULL,
  avatar_url text,
  status character varying(20) NOT NULL DEFAULT 'pending'::character varying
    CHECK (status::text = ANY (ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying]::text[])),
  assigned_role character varying(20)
    CHECK (assigned_role IS NULL OR assigned_role::text = ANY (ARRAY['student'::character varying, 'teacher'::character varying]::text[])),
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  rejection_reason text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT access_requests_pkey PRIMARY KEY (id),
  CONSTRAINT access_requests_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT access_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users_profile(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.drive_folder_permissions (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  program_id uuid NOT NULL,
  user_id uuid NOT NULL,
  email character varying NOT NULL,
  drive_folder_id text NOT NULL,
  permission_id text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT drive_folder_permissions_pkey PRIMARY KEY (id),
  CONSTRAINT drive_folder_permissions_unique UNIQUE (program_id, user_id, drive_folder_id),
  CONSTRAINT dfp_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.diploma_programs(id) ON DELETE CASCADE,
  CONSTRAINT dfp_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users_profile(id) ON DELETE CASCADE
);



