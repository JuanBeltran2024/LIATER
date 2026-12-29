-- ========================================================================================
-- MIGRACIÓN: SOLICITUDES DE ACCESO CON GOOGLE + PERMISOS PRIVADOS EN GOOGLE DRIVE - LIATER
-- ========================================================================================
-- Idempotente: segura para ejecutarse múltiples veces en Supabase Cloud y Preview.
-- 1. Crea public.access_requests (lista de espera para cuentas Google nuevas).
-- 2. Crea public.drive_folder_permissions (seguimiento de permisos reader por usuario/carpeta).
-- 3. Endurece políticas RLS abiertas (TO authenticated USING (true)) con is_active_platform_user().
-- 4. Crea RPC register_or_get_access_request() para vincular o registrar solicitudes al iniciar con Google.
-- ========================================================================================

-- 1. Tabla de solicitudes de acceso (lista de espera)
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

CREATE INDEX IF NOT EXISTS idx_access_requests_status ON public.access_requests(status);
CREATE INDEX IF NOT EXISTS idx_access_requests_email ON public.access_requests(lower(email));

ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "access_requests_admin_all" ON public.access_requests;
CREATE POLICY "access_requests_admin_all"
  ON public.access_requests FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "access_requests_read_own" ON public.access_requests;
CREATE POLICY "access_requests_read_own"
  ON public.access_requests FOR SELECT
  USING (auth_user_id = auth.uid());

-- 2. Tabla de seguimiento de permisos privados en Google Drive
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

CREATE INDEX IF NOT EXISTS idx_dfp_user_id ON public.drive_folder_permissions(user_id);
CREATE INDEX IF NOT EXISTS idx_dfp_program_id ON public.drive_folder_permissions(program_id);

ALTER TABLE public.drive_folder_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dfp_admin_all" ON public.drive_folder_permissions;
CREATE POLICY "dfp_admin_all"
  ON public.drive_folder_permissions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. Función helper: solo usuarios aprobados y activos en la plataforma
CREATE OR REPLACE FUNCTION public.is_active_platform_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users_profile
    WHERE auth_user_id = auth.uid()
      AND COALESCE(is_active, true) = true
  );
$$;

-- 4. Endurecer políticas RLS permisivas para bloquear cuentas en lista de espera
DO $$
BEGIN
  -- users_profile: lectura de profesores solo para usuarios activos
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'users_profile'
  ) THEN
    DROP POLICY IF EXISTS "users_profile_read_teachers" ON public.users_profile;
    CREATE POLICY "users_profile_read_teachers"
      ON public.users_profile FOR SELECT
      USING (public.is_active_platform_user() AND role = 'teacher');
  END IF;

  -- forum_threads
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'forum_threads'
  ) THEN
    DROP POLICY IF EXISTS "forum_threads_read" ON public.forum_threads;
    CREATE POLICY "forum_threads_read"
      ON public.forum_threads FOR SELECT TO authenticated
      USING (public.is_active_platform_user());

    DROP POLICY IF EXISTS "forum_threads_create" ON public.forum_threads;
    CREATE POLICY "forum_threads_create"
      ON public.forum_threads FOR INSERT TO authenticated
      WITH CHECK (public.is_active_platform_user());

    DROP POLICY IF EXISTS "forum_threads_modify" ON public.forum_threads;
    CREATE POLICY "forum_threads_modify"
      ON public.forum_threads FOR UPDATE TO authenticated
      USING (public.is_active_platform_user());

    DROP POLICY IF EXISTS "forum_threads_remove" ON public.forum_threads;
    CREATE POLICY "forum_threads_remove"
      ON public.forum_threads FOR DELETE TO authenticated
      USING (public.is_active_platform_user());
  END IF;

  -- forum_posts
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'forum_posts'
  ) THEN
    DROP POLICY IF EXISTS "forum_posts_read" ON public.forum_posts;
    CREATE POLICY "forum_posts_read"
      ON public.forum_posts FOR SELECT TO authenticated
      USING (public.is_active_platform_user());

    DROP POLICY IF EXISTS "forum_posts_create" ON public.forum_posts;
    CREATE POLICY "forum_posts_create"
      ON public.forum_posts FOR INSERT TO authenticated
      WITH CHECK (public.is_active_platform_user());

    DROP POLICY IF EXISTS "forum_posts_modify" ON public.forum_posts;
    CREATE POLICY "forum_posts_modify"
      ON public.forum_posts FOR UPDATE TO authenticated
      USING (public.is_active_platform_user());

    DROP POLICY IF EXISTS "forum_posts_remove" ON public.forum_posts;
    CREATE POLICY "forum_posts_remove"
      ON public.forum_posts FOR DELETE TO authenticated
      USING (public.is_active_platform_user());
  END IF;

  -- forum_reactions
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'forum_reactions'
  ) THEN
    DROP POLICY IF EXISTS "forum_reactions_all" ON public.forum_reactions;
    CREATE POLICY "forum_reactions_all"
      ON public.forum_reactions FOR ALL TO authenticated
      USING (public.is_active_platform_user())
      WITH CHECK (public.is_active_platform_user());
  END IF;

  -- forum_read_status
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'forum_read_status'
  ) THEN
    DROP POLICY IF EXISTS "forum_read_status_all" ON public.forum_read_status;
    CREATE POLICY "forum_read_status_all"
      ON public.forum_read_status FOR ALL TO authenticated
      USING (public.is_active_platform_user())
      WITH CHECK (public.is_active_platform_user());
  END IF;

  -- work_groups
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'work_groups'
  ) THEN
    DROP POLICY IF EXISTS "work_groups_select" ON public.work_groups;
    CREATE POLICY "work_groups_select"
      ON public.work_groups FOR SELECT
      USING (public.is_active_platform_user());
  END IF;

  -- work_group_members
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'work_group_members'
  ) THEN
    DROP POLICY IF EXISTS "work_group_members_select" ON public.work_group_members;
    CREATE POLICY "work_group_members_select"
      ON public.work_group_members FOR SELECT
      USING (public.is_active_platform_user());
  END IF;

  -- work_group_materials
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'work_group_materials'
  ) THEN
    DROP POLICY IF EXISTS "work_group_materials_select" ON public.work_group_materials;
    CREATE POLICY "work_group_materials_select"
      ON public.work_group_materials FOR SELECT
      USING (public.is_active_platform_user());
  END IF;
END
$$;

-- 5. RPC para registrar o consultar solicitud de acceso al iniciar con Google
CREATE OR REPLACE FUNCTION public.register_or_get_access_request()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_meta jsonb;
  v_confirmed_at timestamptz;
  v_profile public.users_profile%ROWTYPE;
  v_request public.access_requests%ROWTYPE;
  v_full_name text;
  v_avatar_url text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('kind', 'unauthenticated');
  END IF;

  SELECT u.email, COALESCE(u.raw_user_meta_data, '{}'::jsonb), u.email_confirmed_at
    INTO v_email, v_meta, v_confirmed_at
  FROM auth.users u
  WHERE u.id = v_uid;

  IF v_email IS NULL THEN
    RETURN jsonb_build_object('kind', 'missing_email');
  END IF;

  -- 1. ¿Ya tiene un perfil vinculado por auth_user_id?
  SELECT * INTO v_profile
  FROM public.users_profile
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('kind', 'active_profile', 'is_active', COALESCE(v_profile.is_active, true));
  END IF;

  -- 2. ¿Existe un perfil previo con el mismo correo?
  SELECT * INTO v_profile
  FROM public.users_profile
  WHERE lower(email) = lower(v_email)
  LIMIT 1;

  IF FOUND THEN
    IF v_profile.auth_user_id IS NULL AND v_confirmed_at IS NOT NULL THEN
      UPDATE public.users_profile
      SET auth_user_id = v_uid
      WHERE id = v_profile.id;
      RETURN jsonb_build_object('kind', 'linked_profile', 'is_active', COALESCE(v_profile.is_active, true));
    ELSE
      RETURN jsonb_build_object('kind', 'email_conflict');
    END IF;
  END IF;

  -- 3. ¿Ya existe una solicitud para este usuario?
  SELECT * INTO v_request
  FROM public.access_requests
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('kind', 'access_request', 'request', to_jsonb(v_request));
  END IF;

  -- 4. Crear solicitud nueva en estado pendiente (solo nombre y correo de Google)
  v_full_name := COALESCE(
    NULLIF(btrim(v_meta->>'full_name'), ''),
    NULLIF(btrim(v_meta->>'name'), ''),
    split_part(v_email, '@', 1)
  );
  v_avatar_url := COALESCE(
    NULLIF(btrim(v_meta->>'avatar_url'), ''),
    NULLIF(btrim(v_meta->>'picture'), '')
  );

  INSERT INTO public.access_requests (
    auth_user_id,
    email,
    full_name,
    avatar_url,
    status
  )
  VALUES (
    v_uid,
    lower(btrim(v_email)),
    v_full_name,
    v_avatar_url,
    'pending'
  )
  RETURNING * INTO v_request;

  RETURN jsonb_build_object('kind', 'access_request', 'request', to_jsonb(v_request));
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_or_get_access_request() TO authenticated;

NOTIFY pgrst, 'reload schema';
