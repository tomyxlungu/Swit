-- Public candidate-application schema.
-- Candidate/application writes remain server-only for this phase; no anon
-- policies or grants are added here.

-- Reuse logo_url from the core schema. Branding fields remain optional.
ALTER TABLE public.companies
  ADD COLUMN brand_colour text,
  ADD COLUMN cover_image_url text,
  ADD CONSTRAINT companies_brand_colour_hex_check
    CHECK (
      brand_colour IS NULL
      OR brand_colour ~ '^#[0-9A-Fa-f]{6}$'
    );

-- The composite key lets child rows prove that their vacancy belongs to the
-- same company recorded on the child row.
ALTER TABLE public.vacancies
  ADD CONSTRAINT vacancies_id_company_id_key UNIQUE (id, company_id);

CREATE TABLE public.vacancy_form_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  vacancy_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  definition jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CONSTRAINT vacancy_form_versions_definition_check
    CHECK (
      jsonb_typeof(definition) = 'object'
      AND jsonb_typeof(definition -> 'sections') = 'array'
    ),
  CONSTRAINT vacancy_form_versions_vacancy_company_fkey
    FOREIGN KEY (vacancy_id, company_id)
    REFERENCES public.vacancies (id, company_id)
    ON DELETE RESTRICT,
  CONSTRAINT vacancy_form_versions_vacancy_version_key
    UNIQUE (vacancy_id, version_number),
  CONSTRAINT vacancy_form_versions_id_vacancy_company_key
    UNIQUE (id, vacancy_id, company_id)
);

-- Mirrors the local application's stage-based status model. The pipeline
-- metadata table is unnecessary here because local stages belong directly to
-- a vacancy and applications reference a vacancy-specific stage.
CREATE TABLE public.vacancy_pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  vacancy_id uuid NOT NULL,
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  default_key text CHECK (
    default_key IS NULL
    OR default_key IN (
      'new', 'review', 'shortlist', 'assessment', 'interview', 'offer',
      'hired', 'rejected', 'withdrawn'
    )
  ),
  kind text NOT NULL DEFAULT 'active'
    CHECK (kind IN ('active', 'hired', 'rejected', 'withdrawn')),
  sort_order integer NOT NULL DEFAULT 0,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vacancy_pipeline_stages_vacancy_company_fkey
    FOREIGN KEY (vacancy_id, company_id)
    REFERENCES public.vacancies (id, company_id)
    ON DELETE RESTRICT,
  CONSTRAINT vacancy_pipeline_stages_id_vacancy_company_key
    UNIQUE (id, vacancy_id, company_id),
  CONSTRAINT vacancy_pipeline_stages_vacancy_default_key
    UNIQUE (vacancy_id, default_key)
);

COMMENT ON COLUMN public.vacancy_pipeline_stages.default_key IS
  'Stable idempotency key for an Expo default stage; NULL for custom stages.';

CREATE TABLE public.candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL
    REFERENCES public.companies (id) ON DELETE RESTRICT,
  full_name text NOT NULL CHECK (length(btrim(full_name)) > 0),
  email text NOT NULL CHECK (length(btrim(email)) > 0),
  phone text,
  location text,
  headline text,
  experience_years integer CHECK (experience_years IS NULL OR experience_years >= 0),
  skills text[] NOT NULL DEFAULT ARRAY[]::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT candidates_id_company_id_key UNIQUE (id, company_id)
);

-- Match the existing repository's normalized, company-scoped email lookup.
CREATE UNIQUE INDEX candidates_company_normalized_email_key
  ON public.candidates (company_id, lower(btrim(email)));

CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  vacancy_id uuid NOT NULL,
  candidate_id uuid NOT NULL,
  form_version_id uuid NOT NULL,
  stage_id uuid NOT NULL,
  cover_note text,
  source text,
  tracking_token uuid UNIQUE,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT applications_vacancy_company_fkey
    FOREIGN KEY (vacancy_id, company_id)
    REFERENCES public.vacancies (id, company_id)
    ON DELETE RESTRICT,
  CONSTRAINT applications_candidate_company_fkey
    FOREIGN KEY (candidate_id, company_id)
    REFERENCES public.candidates (id, company_id)
    ON DELETE RESTRICT,
  CONSTRAINT applications_form_version_vacancy_company_fkey
    FOREIGN KEY (form_version_id, vacancy_id, company_id)
    REFERENCES public.vacancy_form_versions (id, vacancy_id, company_id)
    ON DELETE RESTRICT,
  CONSTRAINT applications_stage_vacancy_company_fkey
    FOREIGN KEY (stage_id, vacancy_id, company_id)
    REFERENCES public.vacancy_pipeline_stages (id, vacancy_id, company_id)
    ON DELETE RESTRICT
);

CREATE TABLE public.application_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL
    REFERENCES public.applications (id) ON DELETE CASCADE,
  field_id text,
  field_label text NOT NULL,
  field_type text NOT NULL CHECK (
    field_type IN (
      'short_text', 'long_text', 'email', 'phone', 'number', 'date',
      'single_choice', 'multi_choice', 'yes_no', 'file_upload'
    )
  ),
  value text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX application_answers_application_field_key
  ON public.application_answers (application_id, field_id)
  WHERE field_id IS NOT NULL;

CREATE TABLE public.application_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL
    REFERENCES public.applications (id) ON DELETE RESTRICT,
  field_id text,
  file_name text NOT NULL CHECK (length(btrim(file_name)) > 0),
  mime_type text NOT NULL CHECK (length(btrim(mime_type)) > 0),
  file_size bigint NOT NULL CHECK (file_size >= 0),
  storage_path text NOT NULL CHECK (length(btrim(storage_path)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.application_documents IS
  'Private file metadata only. Before deleting an application, a server-side flow must remove its objects through the Supabase Storage API, then delete document metadata and the application. SQL does not delete Storage objects.';

CREATE INDEX vacancy_form_versions_company_vacancy_idx
  ON public.vacancy_form_versions (company_id, vacancy_id, version_number DESC);

CREATE INDEX vacancy_form_versions_vacancy_company_idx
  ON public.vacancy_form_versions (vacancy_id, company_id);

CREATE INDEX vacancy_pipeline_stages_company_vacancy_order_idx
  ON public.vacancy_pipeline_stages (
    company_id, vacancy_id, is_archived, sort_order
  );

CREATE INDEX vacancy_pipeline_stages_vacancy_company_idx
  ON public.vacancy_pipeline_stages (vacancy_id, company_id);

CREATE INDEX applications_company_vacancy_submitted_idx
  ON public.applications (company_id, vacancy_id, submitted_at DESC);

CREATE INDEX applications_company_candidate_submitted_idx
  ON public.applications (company_id, candidate_id, submitted_at DESC);

CREATE INDEX applications_vacancy_company_fk_idx
  ON public.applications (vacancy_id, company_id);

CREATE INDEX applications_candidate_company_fk_idx
  ON public.applications (candidate_id, company_id);

CREATE INDEX applications_form_version_vacancy_company_fk_idx
  ON public.applications (form_version_id, vacancy_id, company_id);

CREATE INDEX applications_stage_vacancy_company_fk_idx
  ON public.applications (stage_id, vacancy_id, company_id);

CREATE INDEX application_answers_application_id_idx
  ON public.application_answers (application_id, created_at);

CREATE INDEX application_documents_application_id_idx
  ON public.application_documents (application_id, created_at);

-- RLS and explicit grants are both required: policies alone do not remove
-- table privileges that may be granted by project defaults.
ALTER TABLE public.vacancy_form_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vacancy_pipeline_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.vacancy_form_versions,
  public.vacancy_pipeline_stages,
  public.candidates,
  public.applications,
  public.application_answers,
  public.application_documents
FROM PUBLIC, anon, authenticated;

GRANT UPDATE (brand_colour, cover_image_url)
  ON TABLE public.companies TO authenticated;

GRANT SELECT ON TABLE
  public.vacancy_form_versions,
  public.vacancy_pipeline_stages,
  public.candidates,
  public.applications,
  public.application_answers,
  public.application_documents
TO authenticated;

-- Company members can publish immutable form snapshots. A draft can only be
-- marked published; clients cannot rewrite its definition or delete history.
GRANT INSERT (
  company_id, vacancy_id, version_number, definition, published_at
) ON TABLE public.vacancy_form_versions TO authenticated;
GRANT UPDATE (published_at)
  ON TABLE public.vacancy_form_versions TO authenticated;

GRANT INSERT (company_id, vacancy_id, name, kind, sort_order)
  ON TABLE public.vacancy_pipeline_stages TO authenticated;
GRANT UPDATE (name, kind, sort_order, is_archived)
  ON TABLE public.vacancy_pipeline_stages TO authenticated;

-- Recruiters may move an application through its vacancy's pipeline, but no
-- authenticated client can directly create/delete application records or
-- mutate candidate-submitted answers and documents in this phase.
GRANT UPDATE (stage_id) ON TABLE public.applications TO authenticated;

CREATE POLICY vacancy_form_versions_select_company_members
  ON public.vacancy_form_versions
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY vacancy_form_versions_insert_company_members
  ON public.vacancy_form_versions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_company_role(
      company_id, ARRAY['owner', 'admin', 'recruiter']
    )
  );

CREATE POLICY vacancy_form_versions_publish_company_members
  ON public.vacancy_form_versions
  FOR UPDATE TO authenticated
  USING (
    published_at IS NULL
    AND public.has_company_role(
      company_id, ARRAY['owner', 'admin', 'recruiter']
    )
  )
  WITH CHECK (
    published_at IS NOT NULL
    AND public.has_company_role(
      company_id, ARRAY['owner', 'admin', 'recruiter']
    )
  );

CREATE POLICY vacancy_pipeline_stages_select_company_members
  ON public.vacancy_pipeline_stages
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY vacancy_pipeline_stages_insert_company_members
  ON public.vacancy_pipeline_stages
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_company_role(
      company_id, ARRAY['owner', 'admin', 'recruiter']
    )
  );

CREATE POLICY vacancy_pipeline_stages_update_company_members
  ON public.vacancy_pipeline_stages
  FOR UPDATE TO authenticated
  USING (
    public.has_company_role(
      company_id, ARRAY['owner', 'admin', 'recruiter']
    )
  )
  WITH CHECK (
    public.has_company_role(
      company_id, ARRAY['owner', 'admin', 'recruiter']
    )
  );

CREATE POLICY candidates_select_company_members
  ON public.candidates
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY applications_select_company_members
  ON public.applications
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY applications_update_stage_company_members
  ON public.applications
  FOR UPDATE TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

CREATE POLICY application_answers_select_company_members
  ON public.application_answers
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.applications AS application
      WHERE application.id = application_answers.application_id
        AND public.is_company_member(application.company_id)
    )
  );

CREATE POLICY application_documents_select_company_members
  ON public.application_documents
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.applications AS application
      WHERE application.id = application_documents.application_id
        AND public.is_company_member(application.company_id)
    )
  );

CREATE TRIGGER applications_set_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- The Expo application's SEED_PIPELINE_STAGES, in the same order and with the
-- same categories: New, Under review, Shortlisted, Assessment, Interview,
-- Offer, Hired, Rejected, Withdrawn. Stage rows are vacancy-specific.
CREATE FUNCTION public.provision_default_vacancy_pipeline_stages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  INSERT INTO public.vacancy_pipeline_stages (
    company_id, vacancy_id, default_key, name, kind, sort_order
  )
  VALUES
    (NEW.company_id, NEW.id, 'new', 'New', 'active', 0),
    (NEW.company_id, NEW.id, 'review', 'Under review', 'active', 1),
    (NEW.company_id, NEW.id, 'shortlist', 'Shortlisted', 'active', 2),
    (NEW.company_id, NEW.id, 'assessment', 'Assessment', 'active', 3),
    (NEW.company_id, NEW.id, 'interview', 'Interview', 'active', 4),
    (NEW.company_id, NEW.id, 'offer', 'Offer', 'active', 5),
    (NEW.company_id, NEW.id, 'hired', 'Hired', 'hired', 6),
    (NEW.company_id, NEW.id, 'rejected', 'Rejected', 'rejected', 7),
    (NEW.company_id, NEW.id, 'withdrawn', 'Withdrawn', 'withdrawn', 8)
  ON CONFLICT (vacancy_id, default_key) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.provision_default_vacancy_pipeline_stages()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER vacancies_provision_default_pipeline_stages
  AFTER INSERT ON public.vacancies
  FOR EACH ROW
  EXECUTE FUNCTION public.provision_default_vacancy_pipeline_stages();

-- Provision existing vacancies that have no stage rows. Existing custom
-- vacancy-specific pipelines, if present, are left intact.
INSERT INTO public.vacancy_pipeline_stages (
  company_id, vacancy_id, default_key, name, kind, sort_order
)
SELECT vacancy.company_id, vacancy.id, default_stage.default_key,
       default_stage.name,
       default_stage.kind, default_stage.sort_order
FROM public.vacancies AS vacancy
CROSS JOIN (
  VALUES
    ('new', 'New', 'active', 0),
    ('review', 'Under review', 'active', 1),
    ('shortlist', 'Shortlisted', 'active', 2),
    ('assessment', 'Assessment', 'active', 3),
    ('interview', 'Interview', 'active', 4),
    ('offer', 'Offer', 'active', 5),
    ('hired', 'Hired', 'hired', 6),
    ('rejected', 'Rejected', 'rejected', 7),
    ('withdrawn', 'Withdrawn', 'withdrawn', 8)
) AS default_stage(default_key, name, kind, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.vacancy_pipeline_stages AS existing_stage
  WHERE existing_stage.vacancy_id = vacancy.id
)
ON CONFLICT (vacancy_id, default_key) DO NOTHING;
