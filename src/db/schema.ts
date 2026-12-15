export const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  industry TEXT,
  location TEXT,
  website TEXT,
  hiring_link TEXT,
  about TEXT,
  vision TEXT,
  logo_url TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS company_members (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner'
    CHECK (role IN ('owner', 'admin', 'recruiter')),
  created_at TEXT NOT NULL,
  UNIQUE (company_id, profile_id)
);

CREATE TABLE IF NOT EXISTS job_categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS job_roles (
  id TEXT PRIMARY KEY NOT NULL,
  category_id TEXT NOT NULL REFERENCES job_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS form_templates (
  id TEXT PRIMARY KEY NOT NULL,
  role_id TEXT REFERENCES job_roles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_system INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS form_sections (
  id TEXT PRIMARY KEY NOT NULL,
  template_id TEXT NOT NULL REFERENCES form_templates(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS form_fields (
  id TEXT PRIMARY KEY NOT NULL,
  section_id TEXT NOT NULL REFERENCES form_sections(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  description TEXT,
  field_type TEXT NOT NULL
    CHECK (field_type IN (
      'short_text', 'long_text', 'email', 'phone', 'number', 'date',
      'single_choice', 'multi_choice', 'yes_no', 'file_upload'
    )),
  is_required INTEGER NOT NULL DEFAULT 0,
  options TEXT,
  placeholder TEXT,
  accepted_types TEXT,
  max_files INTEGER,
  max_file_size_mb INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_form_sections_template
  ON form_sections(template_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_form_fields_section
  ON form_fields(section_id, sort_order);

CREATE TABLE IF NOT EXISTS pipeline_templates (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_system INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pipeline_template_stages (
  id TEXT PRIMARY KEY NOT NULL,
  template_id TEXT NOT NULL REFERENCES pipeline_templates(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'active'
    CHECK (kind IN ('active', 'hired', 'rejected', 'withdrawn')),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_pipeline_stages_template
  ON pipeline_template_stages(template_id, sort_order);

CREATE TABLE IF NOT EXISTS vacancies (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES job_categories(id) ON DELETE SET NULL,
  role_id TEXT REFERENCES job_roles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  department TEXT,
  location TEXT,
  employment_type TEXT NOT NULL
    CHECK (employment_type IN ('Full-time', 'Part-time', 'Contract', 'Internship')),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'open', 'paused', 'closed')),
  description TEXT NOT NULL DEFAULT '',
  salary TEXT,
  slug TEXT NOT NULL UNIQUE,
  form_version_id TEXT REFERENCES vacancy_form_versions(id) ON DELETE SET NULL,
  closes_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_vacancies_company_status
  ON vacancies(company_id, status);

CREATE TABLE IF NOT EXISTS vacancy_form_versions (
  id TEXT PRIMARY KEY NOT NULL,
  vacancy_id TEXT NOT NULL REFERENCES vacancies(id) ON DELETE CASCADE,
  template_id TEXT REFERENCES form_templates(id) ON DELETE SET NULL,
  version_number INTEGER NOT NULL DEFAULT 1,
  definition TEXT NOT NULL,
  created_at TEXT NOT NULL,
  published_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_form_versions_vacancy
  ON vacancy_form_versions(vacancy_id, version_number);

CREATE TABLE IF NOT EXISTS vacancy_pipelines (
  id TEXT PRIMARY KEY NOT NULL,
  vacancy_id TEXT NOT NULL UNIQUE REFERENCES vacancies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vacancy_pipeline_stages (
  id TEXT PRIMARY KEY NOT NULL,
  vacancy_id TEXT NOT NULL REFERENCES vacancies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'active'
    CHECK (kind IN ('active', 'hired', 'rejected', 'withdrawn')),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_vacancy_stages_vacancy
  ON vacancy_pipeline_stages(vacancy_id, sort_order);

CREATE TABLE IF NOT EXISTS candidates (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  location TEXT,
  headline TEXT,
  experience_years INTEGER,
  skills TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (company_id, email)
);

CREATE INDEX IF NOT EXISTS idx_candidates_company
  ON candidates(company_id, email);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY NOT NULL,
  vacancy_id TEXT NOT NULL REFERENCES vacancies(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  stage_id TEXT NOT NULL REFERENCES vacancy_pipeline_stages(id) ON DELETE RESTRICT,
  cover_note TEXT,
  source TEXT,
  tracking_token TEXT UNIQUE,
  submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_applications_vacancy
  ON applications(vacancy_id, submitted_at);

CREATE INDEX IF NOT EXISTS idx_applications_stage
  ON applications(stage_id);

CREATE TABLE IF NOT EXISTS candidate_profile_mappings (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  form_field_id TEXT NOT NULL,
  candidate_field TEXT NOT NULL
    CHECK (candidate_field IN (
      'full_name', 'email', 'phone', 'location',
      'headline', 'experience_years', 'skills'
    )),
  created_at TEXT NOT NULL,
  UNIQUE(company_id, form_field_id)
);

CREATE INDEX IF NOT EXISTS idx_candidate_profile_mappings_company
  ON candidate_profile_mappings(company_id);

CREATE TABLE IF NOT EXISTS application_answers (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  field_id TEXT REFERENCES form_fields(id) ON DELETE SET NULL,
  field_label TEXT NOT NULL,
  field_type TEXT NOT NULL,
  value TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_answers_application
  ON application_answers(application_id);

CREATE TABLE IF NOT EXISTS application_documents (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  field_id TEXT REFERENCES form_fields(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_documents_application
  ON application_documents(application_id);

CREATE TABLE IF NOT EXISTS application_notes (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  author_profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notes_application
  ON application_notes(application_id, created_at);

CREATE TABLE IF NOT EXISTS application_activity (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  from_stage_id TEXT REFERENCES vacancy_pipeline_stages(id) ON DELETE SET NULL,
  to_stage_id TEXT REFERENCES vacancy_pipeline_stages(id) ON DELETE SET NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_application_activity
  ON application_activity(application_id, created_at);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'cancelled')),
  started_at TEXT NOT NULL,
  expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_company
  ON subscriptions(company_id, status);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'ZMW',
  provider TEXT,
  provider_reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  paid_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY NOT NULL,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  vacancy_id TEXT REFERENCES vacancies(id) ON DELETE SET NULL,
  application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
  actor_profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_activity_company
  ON activity_logs(company_id, created_at);
`;

/**
 * Vacancy-specific forms can add fields that do not exist in the reusable
 * template tables. Answers and documents therefore snapshot the field label
 * and type, and no longer depend on a form_fields foreign key.
 */
export const SCHEMA_V2 = `
ALTER TABLE applications
  ADD COLUMN form_version_id TEXT
  REFERENCES vacancy_form_versions(id) ON DELETE SET NULL;

UPDATE applications
SET form_version_id = (
  SELECT vfv.id
  FROM vacancy_form_versions vfv
  WHERE vfv.vacancy_id = applications.vacancy_id
    AND COALESCE(vfv.published_at, vfv.created_at) <= applications.submitted_at
  ORDER BY vfv.version_number DESC
  LIMIT 1
)
WHERE form_version_id IS NULL;

CREATE TABLE application_answers_v2 (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  field_id TEXT,
  field_label TEXT NOT NULL,
  field_type TEXT NOT NULL,
  value TEXT,
  created_at TEXT NOT NULL
);

INSERT INTO application_answers_v2 (
  id, application_id, field_id, field_label, field_type, value, created_at
)
SELECT
  id, application_id, field_id, field_label, field_type, value, created_at
FROM application_answers;

DROP TABLE application_answers;
ALTER TABLE application_answers_v2 RENAME TO application_answers;
CREATE INDEX IF NOT EXISTS idx_answers_application
  ON application_answers(application_id);

CREATE TABLE application_documents_v2 (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  field_id TEXT,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  created_at TEXT NOT NULL
);

INSERT INTO application_documents_v2 (
  id, application_id, field_id, file_name, file_type, file_size,
  storage_path, created_at
)
SELECT
  id, application_id, field_id, file_name, file_type, file_size,
  storage_path, created_at
FROM application_documents;

DROP TABLE application_documents;
ALTER TABLE application_documents_v2 RENAME TO application_documents;
CREATE INDEX IF NOT EXISTS idx_documents_application
  ON application_documents(application_id);
`;

export type Migration = {
  version: number;
  sql: string;
};

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    sql: SCHEMA_V1,
  },
  {
    version: 2,
    sql: SCHEMA_V2,
  },
  {
    version: 3,
    sql: `
      ALTER TABLE vacancy_pipeline_stages
      ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;

      CREATE INDEX IF NOT EXISTS idx_vacancy_stages_active
        ON vacancy_pipeline_stages(vacancy_id, is_archived, sort_order);
    `,
  },
  {
    version: 4,
    sql: `
      CREATE TABLE IF NOT EXISTS candidate_profile_mappings (
        id TEXT PRIMARY KEY NOT NULL,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        form_field_id TEXT NOT NULL,
        candidate_field TEXT NOT NULL
          CHECK (candidate_field IN (
            'full_name', 'email', 'phone', 'location',
            'headline', 'experience_years', 'skills'
          )),
        created_at TEXT NOT NULL,
        UNIQUE(company_id, form_field_id)
      );

      CREATE INDEX IF NOT EXISTS idx_candidate_profile_mappings_company
        ON candidate_profile_mappings(company_id);
    `,
  },
  {
    version: 5,
    sql: `
      CREATE TABLE IF NOT EXISTS in_app_notifications (
        id TEXT PRIMARY KEY NOT NULL,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        recipient_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        type TEXT NOT NULL CHECK (type IN (
          'new_application', 'vacancy_closing_soon', 'vacancy_closed',
          'team_member_joined', 'account_alert'
        )),
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        related_vacancy_id TEXT REFERENCES vacancies(id) ON DELETE SET NULL,
        related_application_id TEXT REFERENCES applications(id) ON DELETE SET NULL,
        event_key TEXT NOT NULL,
        metadata TEXT,
        created_at TEXT NOT NULL,
        read_at TEXT,
        UNIQUE (company_id, recipient_profile_id, event_key)
      );

      CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
        ON in_app_notifications(
          company_id, recipient_profile_id, created_at DESC, id DESC
        );

      CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
        ON in_app_notifications(company_id, recipient_profile_id, read_at);
    `,
  },
  {
    // Correct only missing, orphaned, cross-vacancy or chronologically
    // impossible links. A valid application-to-version link remains immutable.
    version: 6,
    sql: `
      UPDATE applications
      SET form_version_id = (
        SELECT vfv.id
        FROM vacancy_form_versions vfv
        WHERE vfv.vacancy_id = applications.vacancy_id
          AND COALESCE(vfv.published_at, vfv.created_at)
            <= applications.submitted_at
        ORDER BY vfv.version_number DESC
        LIMIT 1
      )
      WHERE applications.form_version_id IS NULL
        OR NOT EXISTS (
          SELECT 1
          FROM vacancy_form_versions current_version
          WHERE current_version.id = applications.form_version_id
        )
        OR EXISTS (
          SELECT 1
          FROM vacancy_form_versions current_version
          WHERE current_version.id = applications.form_version_id
            AND (
              current_version.vacancy_id <> applications.vacancy_id
              OR COALESCE(current_version.published_at, current_version.created_at)
                > applications.submitted_at
            )
        );
    `,
  },
];
