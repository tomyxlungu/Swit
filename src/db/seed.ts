import type { SQLiteDatabase } from 'expo-sqlite';

import {
    COMPANY,
    SEED_APPLICANTS,
    SEED_VACANCIES,
    createActivePlanState,
    planById,
    type ApplicantStage,
} from '@/constants/workspace';

import {
    DEFAULT_PIPELINE_TEMPLATE_ID,
    DEMO_COMPANY_ID,
    DEMO_PROFILE_ID,
    SYSTEM_PIPELINE_TEMPLATE_ID,
} from './constants';
import {
    SEED_CATEGORIES,
    SEED_PIPELINE_STAGES,
    buildFormBlueprint,
    buildFormDefinition,
} from './seed-blueprints';

type VacancySeedMeta = {
  categoryId: string;
  roleId: string;
  slug: string;
};

const SEED_VACANCY_META: Record<string, VacancySeedMeta> = {
  'vac-designer': {
    categoryId: 'cat-creative',
    roleId: 'role-product-designer',
    slug: 'senior-product-designer-a1b2c3',
  },
  'vac-frontend': {
    categoryId: 'cat-tech',
    roleId: 'role-frontend',
    slug: 'frontend-engineer-b2c3d4',
  },
  'vac-brand': {
    categoryId: 'cat-creative',
    roleId: 'role-brand-strategist',
    slug: 'brand-strategist-c3d4e5',
  },
  'vac-success': {
    categoryId: 'cat-sales',
    roleId: 'role-customer-success',
    slug: 'customer-success-lead-d4e5f6',
  },
  'vac-intern': {
    categoryId: 'cat-tech',
    roleId: 'role-product-manager',
    slug: 'product-intern-e5f6a7',
  },
};

const STAGE_KEY_BY_APPLICANT_STAGE: Record<ApplicantStage, string> = {
  new: 'new',
  reviewing: 'review',
  shortlisted: 'shortlist',
  rejected: 'rejected',
};

function metaForVacancy(id: string, title: string): VacancySeedMeta {
  return (
    SEED_VACANCY_META[id] ?? {
      categoryId: 'cat-creative',
      roleId: 'role-product-designer',
      slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id.slice(-4)}`,
    }
  );
}

function addDays(iso: string, days: number) {
  return new Date(
    new Date(iso).getTime() + days * 24 * 60 * 60 * 1000,
  ).toISOString();
}

/** Insert only missing system catalog rows; never rewrite an existing template. */
async function syncSystemFormCatalog(db: SQLiteDatabase, now: string) {
  for (const category of SEED_CATEGORIES) {
    await db.runAsync(
      `INSERT OR IGNORE INTO job_categories (id, name, slug, sort_order)
       VALUES (?, ?, ?, ?)`,
      [category.id, category.name, category.slug, category.sortOrder],
    );

    for (const role of category.roles) {
      await db.runAsync(
        `INSERT OR IGNORE INTO job_roles (id, category_id, name, slug, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [role.id, role.categoryId, role.name, role.slug, role.sortOrder],
      );

      const templateId = `tpl-${role.id}`;

      await db.runAsync(
        `INSERT OR IGNORE INTO form_templates (
          id, role_id, name, description, is_system, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          templateId,
          role.id,
          `${role.name} application`,
          `Suggested questions for ${role.name.toLowerCase()} candidates.`,
          1,
          now,
        ],
      );

      const blueprint = buildFormBlueprint(role.id);

      for (const [sectionIndex, section] of blueprint.entries()) {
        const sectionId = `sec-${role.id}-${section.key}`;

        await db.runAsync(
          `INSERT OR IGNORE INTO form_sections (
            id, template_id, title, description, sort_order
          ) VALUES (?, ?, ?, ?, ?)`,
          [
            sectionId,
            templateId,
            section.title,
            section.description ?? null,
            sectionIndex,
          ],
        );

        for (const [fieldIndex, field] of section.fields.entries()) {
          await db.runAsync(
            `INSERT OR IGNORE INTO form_fields (
              id, section_id, label, description, field_type, is_required,
              options, placeholder, accepted_types, max_files,
              max_file_size_mb, sort_order, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              `field-${role.id}-${field.key}`,
              sectionId,
              field.label,
              field.description ?? null,
              field.type,
              field.required ? 1 : 0,
              field.options ? JSON.stringify(field.options) : null,
              field.placeholder ?? null,
              field.acceptedTypes
                ? JSON.stringify(field.acceptedTypes)
                : null,
              field.maxFiles ?? null,
              field.maxFileSizeMb ?? null,
              fieldIndex,
              now,
            ],
          );
        }
      }
    }
  }
}

async function ensureSystemFormCatalog(db: SQLiteDatabase) {
  const roleIds = SEED_CATEGORIES.flatMap((category) =>
    category.roles.map((role) => role.id),
  );
  const placeholders = roleIds.map(() => '?').join(', ');
  const existing = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM job_roles WHERE id IN (${placeholders})`,
    roleIds,
  );

  if (existing.length === roleIds.length) return;

  await db.withTransactionAsync(async () => {
    await syncSystemFormCatalog(db, new Date().toISOString());
  });
}

export async function seedDatabase(db: SQLiteDatabase): Promise<void> {
  const existing = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM companies',
  );

  if ((existing?.count ?? 0) > 0) {
    await ensureSystemFormCatalog(db);
    return;
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO profiles (id, name, email, created_at) VALUES (?, ?, ?, ?)',
      [DEMO_PROFILE_ID, 'Demo Recruiter', 'demo@swit.app', now],
    );

    await db.runAsync(
      `INSERT INTO companies (
        id, name, industry, location, website, hiring_link, about, vision,
        logo_url, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        DEMO_COMPANY_ID,
        COMPANY.name,
        COMPANY.industry,
        COMPANY.location,
        COMPANY.website,
        COMPANY.hiringLink,
        COMPANY.about,
        COMPANY.vision,
        null,
        now,
      ],
    );

    await db.runAsync(
      `INSERT INTO company_members (
        id, company_id, profile_id, role, created_at
      ) VALUES (?, ?, ?, ?, ?)`,
      ['member-demo-owner', DEMO_COMPANY_ID, DEMO_PROFILE_ID, 'owner', now],
    );

    await syncSystemFormCatalog(db, now);

    await db.runAsync(
      `INSERT INTO pipeline_templates (id, company_id, name, is_system, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [SYSTEM_PIPELINE_TEMPLATE_ID, null, 'Swit default', 1, now],
    );

    for (const [index, stage] of SEED_PIPELINE_STAGES.entries()) {
      await db.runAsync(
        `INSERT INTO pipeline_template_stages (
          id, template_id, name, kind, sort_order
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          `pstage-system-${stage.key}`,
          SYSTEM_PIPELINE_TEMPLATE_ID,
          stage.name,
          stage.kind,
          index,
        ],
      );
    }

    await db.runAsync(
      `INSERT INTO pipeline_templates (id, company_id, name, is_system, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [DEFAULT_PIPELINE_TEMPLATE_ID, DEMO_COMPANY_ID, 'Standard hiring', 0, now],
    );

    for (const [index, stage] of SEED_PIPELINE_STAGES.entries()) {
      await db.runAsync(
        `INSERT INTO pipeline_template_stages (
          id, template_id, name, kind, sort_order
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          `pstage-standard-${stage.key}`,
          DEFAULT_PIPELINE_TEMPLATE_ID,
          stage.name,
          stage.kind,
          index,
        ],
      );
    }

    for (const vacancy of SEED_VACANCIES) {
      const meta = metaForVacancy(vacancy.id, vacancy.title);
      const closesAt =
        vacancy.status === 'draft'
          ? null
          : addDays(vacancy.createdAt, 14);

      await db.runAsync(
        `INSERT INTO vacancies (
          id, company_id, category_id, role_id, title, department, location,
          employment_type, status, description, salary, slug, form_version_id,
          closes_at, created_at, updated_at, published_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          vacancy.id,
          DEMO_COMPANY_ID,
          meta.categoryId,
          meta.roleId,
          vacancy.title,
          vacancy.department,
          vacancy.location,
          vacancy.type,
          vacancy.status,
          vacancy.description,
          vacancy.salary ?? null,
          meta.slug,
          null,
          closesAt,
          vacancy.createdAt,
          vacancy.createdAt,
          vacancy.status === 'open' ? vacancy.createdAt : null,
        ],
      );
    }

    for (const vacancy of SEED_VACANCIES) {
      const meta = metaForVacancy(vacancy.id, vacancy.title);
      const templateId = `tpl-${meta.roleId}`;
      const formVersionId = `form-${vacancy.id}-v1`;
      const definition = buildFormDefinition(meta.roleId, templateId);

      await db.runAsync(
        `INSERT INTO vacancy_form_versions (
          id, vacancy_id, template_id, version_number, definition,
          created_at, published_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          formVersionId,
          vacancy.id,
          templateId,
          1,
          JSON.stringify(definition),
          vacancy.createdAt,
          vacancy.status === 'open' ? vacancy.createdAt : null,
        ],
      );

      await db.runAsync(
        'UPDATE vacancies SET form_version_id = ? WHERE id = ?',
        [formVersionId, vacancy.id],
      );

      await db.runAsync(
        `INSERT INTO vacancy_pipelines (
          id, vacancy_id, name, created_at
        ) VALUES (?, ?, ?, ?)`,
        [
          `pipe-${vacancy.id}`,
          vacancy.id,
          'Standard hiring',
          vacancy.createdAt,
        ],
      );

      for (const [index, stage] of SEED_PIPELINE_STAGES.entries()) {
        await db.runAsync(
          `INSERT INTO vacancy_pipeline_stages (
            id, vacancy_id, name, kind, sort_order
          ) VALUES (?, ?, ?, ?, ?)`,
          [
            `vstage-${vacancy.id}-${stage.key}`,
            vacancy.id,
            stage.name,
            stage.kind,
            index,
          ],
        );
      }
    }

    for (const applicant of SEED_APPLICANTS) {
      const vacancy = SEED_VACANCIES.find(
        (entry) => entry.id === applicant.vacancyId,
      );

      if (!vacancy) continue;

      const meta = metaForVacancy(vacancy.id, vacancy.title);
      const candidateId = `cand-${applicant.id}`;
      const stageKey = STAGE_KEY_BY_APPLICANT_STAGE[applicant.stage];
      const stageId = `vstage-${applicant.vacancyId}-${stageKey}`;

      await db.runAsync(
        `INSERT INTO candidates (
          id, company_id, full_name, email, phone, location, headline,
          experience_years, skills, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          candidateId,
          DEMO_COMPANY_ID,
          applicant.name,
          applicant.email,
          null,
          applicant.location,
          applicant.headline,
          applicant.experienceYears,
          JSON.stringify(applicant.skills),
          applicant.appliedAt,
        ],
      );

      await db.runAsync(
        `INSERT INTO applications (
          id, vacancy_id, candidate_id, stage_id, cover_note, source,
          tracking_token, form_version_id, submitted_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          applicant.id,
          applicant.vacancyId,
          candidateId,
          stageId,
          applicant.note,
          'seed',
          `track-${applicant.id}`,
          `form-${applicant.vacancyId}-v1`,
          applicant.appliedAt,
          applicant.appliedAt,
        ],
      );

      const answers: [string, string][] = [
        ['full-name', applicant.name],
        ['email', applicant.email],
        ['location', applicant.location],
        ['headline', applicant.headline],
        ['experience', String(applicant.experienceYears)],
        ['skills', applicant.skills.join(', ')],
      ];
      const definition = buildFormDefinition(
        meta.roleId,
        `tpl-${meta.roleId}`,
      );
      const fieldsById = new Map(
        definition.sections
          .flatMap((section) => section.fields)
          .map((field) => [field.id, field]),
      );

      for (const [key, value] of answers) {
        const fieldId = `field-${meta.roleId}-${key}`;
        const field = fieldsById.get(fieldId);

        if (!field) continue;

        await db.runAsync(
          `INSERT INTO application_answers (
            id, application_id, field_id, field_label, field_type, value,
            created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            `answer-${applicant.id}-${key}`,
            applicant.id,
            fieldId,
            field.label,
            field.type,
            value,
            applicant.appliedAt,
          ],
        );
      }

      await db.runAsync(
        `INSERT INTO application_activity (
          id, application_id, type, from_stage_id, to_stage_id, note,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          `activity-${applicant.id}-submitted`,
          applicant.id,
          'submitted',
          null,
          stageId,
          'Application submitted',
          applicant.appliedAt,
        ],
      );

      await db.runAsync(
        `INSERT INTO activity_logs (
          id, company_id, vacancy_id, application_id, actor_profile_id,
          type, description, metadata, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `log-${applicant.id}-received`,
          DEMO_COMPANY_ID,
          applicant.vacancyId,
          applicant.id,
          null,
          'application_received',
          `${applicant.name} applied for ${vacancy.title}`,
          null,
          applicant.appliedAt,
        ],
      );
    }

    for (const vacancy of SEED_VACANCIES) {
      if (vacancy.status !== 'open') continue;

      await db.runAsync(
        `INSERT INTO activity_logs (
          id, company_id, vacancy_id, application_id, actor_profile_id,
          type, description, metadata, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `log-${vacancy.id}-published`,
          DEMO_COMPANY_ID,
          vacancy.id,
          null,
          DEMO_PROFILE_ID,
          'vacancy_published',
          `Vacancy published: ${vacancy.title}`,
          null,
          vacancy.createdAt,
        ],
      );
    }

    const plan = planById('team');
    const activePlan = createActivePlanState(plan);

    await db.runAsync(
      `INSERT INTO subscriptions (
        id, company_id, plan_id, status, started_at, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        'sub-demo-plus',
        DEMO_COMPANY_ID,
        plan.id,
        'active',
        activePlan.startedAt,
        activePlan.expiresAt ?? null,
        now,
      ],
    );
  });
}
