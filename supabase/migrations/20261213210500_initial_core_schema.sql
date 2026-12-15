-- Core multi-company workspace schema.
-- Company creation and membership changes are only available through the
-- security-definer RPCs below; clients cannot write membership rows directly.

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE RESTRICT,
  full_name text NOT NULL DEFAULT '',
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  industry text,
  location text,
  website text,
  hiring_link text,
  about text,
  vision text,
  logo_url text,
  created_by uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.company_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL
    REFERENCES public.companies (id) ON DELETE RESTRICT,
  user_id uuid NOT NULL
    REFERENCES public.profiles (id) ON DELETE RESTRICT,
  role text NOT NULL DEFAULT 'recruiter'
    CHECK (role IN ('owner', 'admin', 'recruiter')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, user_id)
);

CREATE TABLE public.vacancies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL
    REFERENCES public.companies (id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(btrim(title)) > 0),
  department text,
  category_id uuid,
  role_id uuid,
  location text,
  employment_type text NOT NULL
    CHECK (
      employment_type IN ('Full-time', 'Part-time', 'Contract', 'Internship')
    ),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'open', 'paused', 'closed')),
  description text NOT NULL DEFAULT '',
  salary text,
  slug text NOT NULL UNIQUE CHECK (length(btrim(slug)) > 0),
  closes_at timestamptz,
  published_at timestamptz,
  is_archived boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vacancies_deletion_state_check
    CHECK ((deleted_at IS NULL) = (deleted_by IS NULL))
);

CREATE INDEX company_memberships_user_id_idx
  ON public.company_memberships (user_id);

CREATE INDEX vacancies_company_status_idx
  ON public.vacancies (company_id, status);

CREATE INDEX vacancies_company_created_at_idx
  ON public.vacancies (company_id, created_at DESC);

CREATE INDEX vacancies_company_deleted_at_idx
  ON public.vacancies (company_id, deleted_at);

CREATE INDEX companies_created_by_idx
  ON public.companies (created_by);

CREATE INDEX vacancies_created_by_idx
  ON public.vacancies (created_by);

-- Keep updated_at consistent regardless of whether a client or RPC performs
-- the update. The fixed search_path prevents object-shadowing attacks.
CREATE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER companies_set_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER company_memberships_set_updated_at
  BEFORE UPDATE ON public.company_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER vacancies_set_updated_at
  BEFORE UPDATE ON public.vacancies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Company attribution and vacancy ownership are immutable. Moving a row
-- between tenants or changing its creator would otherwise bypass the intended
-- company-scoped permission model.
CREATE FUNCTION public.protect_company_creator()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Company creator cannot be changed'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER companies_protect_creator
  BEFORE UPDATE OF created_by ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.protect_company_creator();

CREATE FUNCTION public.protect_vacancy_attribution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Vacancy company and creator cannot be changed'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER vacancies_protect_attribution
  BEFORE UPDATE OF company_id, created_by ON public.vacancies
  FOR EACH ROW EXECUTE FUNCTION public.protect_vacancy_attribution();

-- Auth metadata is untrusted display data, but the Auth event itself is the
-- trusted source for which profile ID may be inserted or synchronized.
CREATE FUNCTION public.sync_profile_from_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  metadata_name text;
  metadata_avatar text;
BEGIN
  metadata_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
    ''
  );
  metadata_avatar := NULLIF(
    btrim(NEW.raw_user_meta_data ->> 'avatar_url'),
    ''
  );

  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (NEW.id, metadata_name, metadata_avatar)
  ON CONFLICT (id) DO UPDATE
    SET full_name = COALESCE(
          NULLIF(EXCLUDED.full_name, ''),
          public.profiles.full_name
        ),
        avatar_url = COALESCE(
          EXCLUDED.avatar_url,
          public.profiles.avatar_url
        ),
        updated_at = now();

  RETURN NEW;
END;
$$;

CREATE TRIGGER auth_user_profile_sync
  AFTER INSERT OR UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_from_auth_user();

-- Backfill Auth users that existed before this trigger was installed. The
-- primary-key conflict makes this safe to rerun and preserves existing edits.
INSERT INTO public.profiles (id, full_name, avatar_url)
SELECT
  auth_user.id,
  COALESCE(
    NULLIF(btrim(auth_user.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(btrim(auth_user.raw_user_meta_data ->> 'name'), ''),
    ''
  ),
  NULLIF(btrim(auth_user.raw_user_meta_data ->> 'avatar_url'), '')
FROM auth.users AS auth_user
ON CONFLICT (id) DO NOTHING;

-- These SECURITY DEFINER helpers avoid recursive membership-table RLS checks.
-- The owner of these functions is the migration role; row_security is disabled
-- so policy lookups cannot be narrowed by the caller's membership policies.
CREATE FUNCTION public.is_company_member(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_memberships AS membership
    WHERE membership.company_id = p_company_id
      AND membership.user_id = (SELECT auth.uid())
  );
$$;

CREATE FUNCTION public.has_company_role(
  p_company_id uuid,
  p_allowed_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_memberships AS membership
    WHERE membership.company_id = p_company_id
      AND membership.user_id = (SELECT auth.uid())
      AND membership.role = ANY (p_allowed_roles)
  );
$$;

-- This helper describes permissible manager/target/action combinations.
-- manage_company_membership() performs the mutation while holding a company
-- row lock and separately enforces the last-owner invariant.
CREATE FUNCTION public.can_manage_company_membership(
  p_company_id uuid,
  p_target_user_id uuid,
  p_target_role text,
  p_action text
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
  caller_role text;
  current_target_role text;
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR p_target_user_id IS NULL
     OR p_target_user_id = (SELECT auth.uid()) THEN
    RETURN false;
  END IF;

  IF p_action IS NULL
     OR p_action NOT IN ('add', 'update', 'delete')
     OR (p_action IN ('add', 'update')
         AND (
           p_target_role IS NULL
           OR p_target_role NOT IN ('owner', 'admin', 'recruiter')
         )) THEN
    RETURN false;
  END IF;

  SELECT membership.role
    INTO caller_role
  FROM public.company_memberships AS membership
  WHERE membership.company_id = p_company_id
    AND membership.user_id = (SELECT auth.uid());

  IF caller_role IS NULL THEN
    RETURN false;
  END IF;

  IF p_action = 'add' THEN
    IF EXISTS (
      SELECT 1
      FROM public.company_memberships AS membership
      WHERE membership.company_id = p_company_id
        AND membership.user_id = p_target_user_id
    ) OR NOT EXISTS (
      SELECT 1
      FROM public.profiles AS profile
      WHERE profile.id = p_target_user_id
    ) THEN
      RETURN false;
    END IF;

    RETURN (caller_role = 'owner'
            AND p_target_role IN ('owner', 'admin', 'recruiter'))
        OR (caller_role = 'admin' AND p_target_role = 'recruiter');
  END IF;

  IF p_action NOT IN ('update', 'delete') THEN
    RETURN false;
  END IF;

  SELECT membership.role
    INTO current_target_role
  FROM public.company_memberships AS membership
  WHERE membership.company_id = p_company_id
    AND membership.user_id = p_target_user_id;

  IF current_target_role IS NULL THEN
    RETURN false;
  END IF;

  IF caller_role = 'owner' THEN
    RETURN p_action = 'delete'
        OR p_target_role IN ('owner', 'admin', 'recruiter');
  END IF;

  RETURN caller_role = 'admin'
     AND current_target_role = 'recruiter'
     AND (p_action = 'delete' OR p_target_role = 'recruiter');
END;
$$;

-- Create a company and its first owner atomically. This is the only supported
-- way for an ordinary client to create an owner membership.
CREATE FUNCTION public.create_company(
  p_name text,
  p_industry text DEFAULT NULL,
  p_location text DEFAULT NULL,
  p_website text DEFAULT NULL,
  p_hiring_link text DEFAULT NULL,
  p_about text DEFAULT NULL,
  p_vision text DEFAULT NULL,
  p_logo_url text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
  caller_id uuid := (SELECT auth.uid());
  new_company_id uuid;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_name IS NULL OR length(btrim(p_name)) = 0 THEN
    RAISE EXCEPTION 'Company name is required'
      USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.companies (
    name, industry, location, website, hiring_link, about, vision, logo_url,
    created_by
  )
  VALUES (
    btrim(p_name), p_industry, p_location, p_website, p_hiring_link, p_about,
    p_vision, p_logo_url, caller_id
  )
  RETURNING id INTO new_company_id;

  INSERT INTO public.company_memberships (company_id, user_id, role)
  VALUES (new_company_id, caller_id, 'owner');

  RETURN new_company_id;
END;
$$;

-- Membership writes go through this RPC only. Its per-company lock serializes
-- owner removals/demotions so concurrent requests cannot remove the last owner.
CREATE FUNCTION public.manage_company_membership(
  p_company_id uuid,
  p_target_user_id uuid,
  p_action text,
  p_role text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
  target_role text;
  owner_count bigint;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- Serializes all authorization-sensitive membership changes for this tenant.
  PERFORM 1
  FROM public.companies AS company
  WHERE company.id = p_company_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Company not found'
      USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT public.can_manage_company_membership(
    p_company_id, p_target_user_id, p_role, p_action
  ) THEN
    RAISE EXCEPTION 'Not authorized to manage this membership'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT membership.role
    INTO target_role
  FROM public.company_memberships AS membership
  WHERE membership.company_id = p_company_id
    AND membership.user_id = p_target_user_id;

  IF p_action = 'add' THEN
    INSERT INTO public.company_memberships (company_id, user_id, role)
    VALUES (p_company_id, p_target_user_id, p_role);
    RETURN;
  END IF;

  IF target_role = 'owner'
     AND (p_action = 'delete' OR p_role IS DISTINCT FROM 'owner') THEN
    SELECT count(*)
      INTO owner_count
    FROM public.company_memberships AS membership
    WHERE membership.company_id = p_company_id
      AND membership.role = 'owner';

    IF owner_count <= 1 THEN
      RAISE EXCEPTION 'A company must retain at least one owner'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF p_action = 'update' THEN
    UPDATE public.company_memberships
    SET role = p_role
    WHERE company_id = p_company_id
      AND user_id = p_target_user_id;
  ELSE
    DELETE FROM public.company_memberships
    WHERE company_id = p_company_id
      AND user_id = p_target_user_id;
  END IF;
END;
$$;

-- Vacancies are retained for recruitment history. Only owners/admins may
-- soft-delete or restore them; neither operation changes status or archive
-- state, and the row lock serializes concurrent deletion-state changes.
CREATE FUNCTION public.soft_delete_vacancy(p_vacancy_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
  caller_id uuid := (SELECT auth.uid());
  target_company_id uuid;
  target_deleted_at timestamptz;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT vacancy.company_id, vacancy.deleted_at
    INTO target_company_id, target_deleted_at
  FROM public.vacancies AS vacancy
  WHERE vacancy.id = p_vacancy_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vacancy not found'
      USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT public.has_company_role(
    target_company_id, ARRAY['owner', 'admin']
  ) THEN
    RAISE EXCEPTION 'Only company owners and admins can delete vacancies'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF target_deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Vacancy is already deleted'
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.vacancies
  SET deleted_at = now(),
      deleted_by = caller_id
  WHERE id = p_vacancy_id;
END;
$$;

CREATE FUNCTION public.restore_vacancy(p_vacancy_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
DECLARE
  target_company_id uuid;
  target_deleted_at timestamptz;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT vacancy.company_id, vacancy.deleted_at
    INTO target_company_id, target_deleted_at
  FROM public.vacancies AS vacancy
  WHERE vacancy.id = p_vacancy_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vacancy not found'
      USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT public.has_company_role(
    target_company_id, ARRAY['owner', 'admin']
  ) THEN
    RAISE EXCEPTION 'Only company owners and admins can restore vacancies'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF target_deleted_at IS NULL THEN
    RAISE EXCEPTION 'Vacancy is not deleted'
      USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.vacancies
  SET deleted_at = NULL,
      deleted_by = NULL
  WHERE id = p_vacancy_id;
END;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vacancies ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_self_or_coworker
  ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.company_memberships AS viewer_membership
      JOIN public.company_memberships AS profile_membership
        ON profile_membership.company_id = viewer_membership.company_id
      WHERE viewer_membership.user_id = (SELECT auth.uid())
        AND profile_membership.user_id = profiles.id
    )
  );

CREATE POLICY profiles_update_self
  ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY companies_select_members
  ON public.companies
  FOR SELECT TO authenticated
  USING (public.is_company_member(id));

CREATE POLICY companies_update_owner_admin
  ON public.companies
  FOR UPDATE TO authenticated
  USING (public.has_company_role(id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_company_role(id, ARRAY['owner', 'admin']));

CREATE POLICY company_memberships_select_company_members
  ON public.company_memberships
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY vacancies_select_company_members
  ON public.vacancies
  FOR SELECT TO authenticated
  USING (
    public.is_company_member(company_id)
    AND (
      deleted_at IS NULL
      OR public.has_company_role(company_id, ARRAY['owner', 'admin'])
    )
  );

CREATE POLICY vacancies_insert_company_members
  ON public.vacancies
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND public.has_company_role(
      company_id, ARRAY['owner', 'admin', 'recruiter']
    )
  );

CREATE POLICY vacancies_update_authorized_members
  ON public.vacancies
  FOR UPDATE TO authenticated
  USING (
    public.has_company_role(company_id, ARRAY['owner', 'admin'])
    OR (
      deleted_at IS NULL
      AND created_by = (SELECT auth.uid())
      AND public.has_company_role(company_id, ARRAY['recruiter'])
    )
  )
  WITH CHECK (
    (
      deleted_at IS NULL
      AND created_by = (SELECT auth.uid())
    )
    OR public.has_company_role(company_id, ARRAY['owner', 'admin'])
  );

-- No anonymous policies are defined. These grants are intentionally narrower
-- than table ownership; RLS still filters every granted operation. There is no
-- direct DELETE grant or policy for vacancies.
REVOKE ALL ON TABLE public.profiles,
  public.companies,
  public.company_memberships,
  public.vacancies
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url) ON TABLE public.profiles TO authenticated;
GRANT SELECT ON TABLE public.companies TO authenticated;
GRANT UPDATE (
  name, industry, location, website, hiring_link, about, vision, logo_url
) ON TABLE public.companies TO authenticated;
GRANT SELECT ON TABLE public.company_memberships TO authenticated;
GRANT SELECT ON TABLE public.vacancies TO authenticated;
GRANT INSERT (
  company_id, created_by, title, department, category_id, role_id, location,
  employment_type, status, description, salary, slug, closes_at, published_at,
  is_archived
) ON TABLE public.vacancies TO authenticated;
GRANT UPDATE (
  title, department, category_id, role_id, location, employment_type, status,
  description, salary, slug, closes_at, published_at, is_archived
) ON TABLE public.vacancies TO authenticated;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_company_creator()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_vacancy_attribution()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_profile_from_auth_user()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_company_member(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_company_role(uuid, text[])
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.can_manage_company_membership(
  uuid, uuid, text, text
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_company(
  text, text, text, text, text, text, text, text
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.manage_company_membership(
  uuid, uuid, text, text
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.soft_delete_vacancy(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.restore_vacancy(uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.is_company_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_company_role(uuid, text[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_company(
  text, text, text, text, text, text, text, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_company_membership(
  uuid, uuid, text, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.soft_delete_vacancy(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_vacancy(uuid) TO authenticated;
