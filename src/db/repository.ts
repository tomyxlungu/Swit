import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import type {
    CandidateProfileField,
    CandidateProfileMapping,
    FormDefinition,
    FormFieldDefinition,
    FormFieldType,
    JobCategory,
    JobRole,
    PipelineStage,
    PipelineStageKind
} from '@/constants/recruitment';
import {
    createActivePlanState,
    planById,
    slugify,
    type ActivePlanState,
    type Applicant,
    type ApplicantStage,
    type CompanyProfile,
    type Plan,
    type PlanId,
    type Vacancy,
    type VacancyDraft,
    type VacancyStatus,
} from '@/constants/workspace';

import {
    buildApplicationSubmission,
    type ApplicationSubmission,
} from './application-submission';
import {
    DEMO_COMPANY_ID,
    DEMO_PROFILE_ID,
    SYSTEM_PIPELINE_TEMPLATE_ID,
} from './constants';
import { getDatabase } from './database';
import { SEED_PIPELINE_STAGES, buildFormDefinition } from './seed-blueprints';
import {
    mapApplicant,
    mapCompany,
    mapVacancy,
    parseJsonStringArray,
    type ApplicantRow,
    type CompanyRow,
    type FormFieldRow,
    type FormSectionRow,
    type FormTemplateRow,
    type JobCategoryRow,
    type JobRoleRow,
    type PipelineStageRow,
    type PipelineTemplateRow,
    type SubscriptionRow,
    type VacancyFormVersionRow,
    type VacancyRow,
} from './types';

export type {
    ApplicationSubmission,
    ApplicationSubmissionDocument,
    ApplicationSubmissionField,
    ApplicationSubmissionSection
} from './application-submission';

export type WorkspaceSnapshot = {
  company: CompanyProfile;
  vacancies: Vacancy[];
  applicants: Applicant[];
  activePlan: ActivePlanState;
};

export type CreateVacancyInput = {
  id: string;
  companyId: string;
  draft: VacancyDraft;
  publish: boolean;
};

export type ProfileMappingInput = {
  formFieldId: string;
  candidateField: CandidateProfileField;
};

export type CreateApplicationInput = {
  vacancySlug: string;
  candidate: {
    fullName: string;
    email: string;
    phone?: string;
    location?: string;
    headline?: string;
    experienceYears?: number;
    skills?: string[];
  };
  coverNote?: string;
  answers: { fieldId: string; value: string }[];
  documents?: {
    fieldId?: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    storagePath: string;
  }[];
  source?: string;
};

export type CreateApplicationResult = {
  applicationId: string;
  trackingToken: string;
};

export type RoleFormTemplate = {
  id: string;
  name: string;
  description?: string;
  definition: FormDefinition;
};

export type VacancyFormVersion = {
  id: string;
  versionNumber: number;
  definition: FormDefinition;
  createdAt: string;
  publishedAt?: string;
};

export type PublicVacancyApplication = {
  vacancy: Vacancy;
  companyName: string;
  form: VacancyFormVersion;
};

export type VacancyPipeline = {
  id: string;
  name: string;
  stages: PipelineStage[];
};

export type ApplicationActivityType =
  | 'submitted'
  | 'stage_changed'
  | 'note';

export type ApplicationActivity = {
  id: string;
  type: ApplicationActivityType;
  fromStageName: string | null;
  toStageName: string | null;
  note: string | null;
  createdAt: string;
};

export type InAppNotificationType =
  | 'new_application'
  | 'vacancy_closing_soon'
  | 'vacancy_closed'
  | 'team_member_joined'
  | 'account_alert';

export type InAppNotification = {
  id: string;
  companyId: string;
  recipientProfileId: string;
  type: InAppNotificationType;
  title: string;
  message: string;
  relatedVacancyId: string | null;
  relatedApplicationId: string | null;
  eventKey: string;
  metadata: string | null;
  createdAt: string;
  readAt: string | null;
};

export type NotificationDestination = {
  vacancyId: string | null;
  applicationId: string | null;
};

type NotificationInsert = {
  companyId: string;
  recipientProfileId: string;
  type: InAppNotificationType;
  title: string;
  message: string;
  relatedVacancyId?: string | null;
  relatedApplicationId?: string | null;
  eventKey: string;
  metadata?: string | null;
  createdAt?: string;
};

export type CreateNotificationInput = NotificationInsert;

type NotificationRow = {
  id: string;
  company_id: string;
  recipient_profile_id: string;
  type: InAppNotificationType;
  title: string;
  message: string;
  related_vacancy_id: string | null;
  related_application_id: string | null;
  event_key: string;
  metadata: string | null;
  created_at: string;
  read_at: string | null;
};

type ApplicationSubmissionRow = {
  id: string;
  vacancy_id: string;
  submitted_at: string;
  cover_note: string | null;
  form_version_id: string | null;
};

type ApplicationAnswerRow = {
  id: string;
  field_id: string | null;
  field_label: string;
  field_type: string;
  value: string | null;
  created_at: string;
};

type ApplicationDocumentRow = {
  id: string;
  field_id: string | null;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string | null;
  created_at: string;
};

type FormVersionDefinitionRow = {
  id: string;
  version_number: number;
  definition: string;
};

/**
 * Form definitions are JSON snapshots. A corrupt snapshot should not make the
 * whole application unreadable, so fall back to the stored answer labels.
 */
function parseStoredFormDefinition(value: string | null): FormDefinition | null {
  if (!value) return null;

  try {
    const parsed: unknown = JSON.parse(value);

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray((parsed as FormDefinition).sections)
    ) {
      return null;
    }

    return parsed as FormDefinition;
  } catch {
    return null;
  }
}

const STAGE_NAME_BY_APPLICANT_STAGE: Record<ApplicantStage, string> = {
  new: 'New',
  reviewing: 'Under review',
  shortlisted: 'Shortlisted',
  rejected: 'Rejected',
};

const ACTIVITY_DESCRIPTION_BY_STATUS: Record<VacancyStatus, string> = {
  draft: 'Vacancy moved to draft',
  open: 'Vacancy published',
  paused: 'Vacancy paused',
  closed: 'Vacancy closed',
};

const ROLE_CATEGORY_MAP: Record<string, string> = {
  'role-barber': 'cat-beauty',
  'role-hair-stylist': 'cat-beauty',
  'role-accountant': 'cat-finance',
  'role-product-designer': 'cat-creative',
  'role-graphic-designer': 'cat-creative',
  'role-brand-strategist': 'cat-creative',
  'role-sales-assistant': 'cat-sales',
  'role-customer-success': 'cat-sales',
  'role-frontend': 'cat-tech',
  'role-software': 'cat-tech',
  'role-product-manager': 'cat-tech',
  'role-operations-manager': 'cat-operations',
};

const DEPARTMENT_ROLE_DEFAULTS: Record<
  string,
  { categoryId: string; roleId: string }
> = {
  design: { categoryId: 'cat-creative', roleId: 'role-product-designer' },
  engineering: { categoryId: 'cat-tech', roleId: 'role-frontend' },
  marketing: { categoryId: 'cat-creative', roleId: 'role-brand-strategist' },
  operations: { categoryId: 'cat-sales', roleId: 'role-customer-success' },
  product: { categoryId: 'cat-tech', roleId: 'role-product-manager' },
  finance: { categoryId: 'cat-finance', roleId: 'role-accountant' },
  sales: { categoryId: 'cat-sales', roleId: 'role-sales-assistant' },
  'beauty & personal care': {
    categoryId: 'cat-beauty',
    roleId: 'role-barber',
  },
};

function addDays(iso: string, days: number) {
  return new Date(
    new Date(iso).getTime() + days * 24 * 60 * 60 * 1000,
  ).toISOString();
}

async function getVacancyRow(
  db: SQLiteDatabase,
  id: string,
): Promise<VacancyRow> {
  const row = await db.getFirstAsync<VacancyRow>(
    `SELECT v.*, r.name AS role_name, c.name AS category_name
     FROM vacancies v
     LEFT JOIN job_roles r ON r.id = v.role_id
     LEFT JOIN job_categories c ON c.id = v.category_id
     WHERE v.id = ?`,
    [id],
  );

  if (!row) {
    throw new Error(`Vacancy ${id} was not found.`);
  }

  return row;
}

async function loadApplicantRows(
  db: SQLiteDatabase,
  whereClause: string,
  params: (string | number)[],
): Promise<ApplicantRow[]> {
  return db.getAllAsync<ApplicantRow>(
    `SELECT
       a.id,
       a.vacancy_id,
       a.candidate_id,
       a.stage_id,
       a.submitted_at,
       a.cover_note,
       c.full_name,
       c.email,
       c.location,
       c.headline,
       c.experience_years,
       c.skills,
       s.name AS stage_name,
       s.kind AS stage_kind
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id
     JOIN vacancy_pipeline_stages s ON s.id = a.stage_id
     WHERE ${whereClause}
     ORDER BY a.submitted_at DESC`,
    params,
  );
}

async function loadFormDefinitionFromDb(
  db: SQLiteDatabase,
  roleId: string,
  templateId: string,
): Promise<FormDefinition> {
  const template = await db.getFirstAsync<FormTemplateRow>(
    'SELECT * FROM form_templates WHERE id = ?',
    [templateId],
  );

  if (!template) {
    return buildFormDefinition(roleId, templateId);
  }

  const sections = await db.getAllAsync<FormSectionRow>(
    `SELECT * FROM form_sections
     WHERE template_id = ?
     ORDER BY sort_order ASC`,
    [templateId],
  );

  if (sections.length === 0) {
    return buildFormDefinition(roleId, templateId);
  }

  const fields = await db.getAllAsync<FormFieldRow>(
    `SELECT f.*
     FROM form_fields f
     JOIN form_sections s ON s.id = f.section_id
     WHERE s.template_id = ?
     ORDER BY s.sort_order ASC, f.sort_order ASC`,
    [templateId],
  );

  const fieldsBySection = new Map<string, FormFieldRow[]>();

  for (const field of fields) {
    const current = fieldsBySection.get(field.section_id) ?? [];
    current.push(field);
    fieldsBySection.set(field.section_id, current);
  }

  return {
    templateId,
    version: 1,
    sections: sections.map((section) => ({
      id: section.id,
      title: section.title,
      description: section.description ?? undefined,
      sortOrder: section.sort_order,
      fields: (fieldsBySection.get(section.id) ?? []).map((field) => ({
        id: field.id,
        label: field.label,
        description: field.description ?? undefined,
        type: field.field_type as FormFieldType,
        required: Boolean(field.is_required),
        options: parseJsonStringArray(field.options),
        placeholder: field.placeholder ?? undefined,
        acceptedTypes: parseJsonStringArray(field.accepted_types),
        maxFiles: field.max_files ?? undefined,
        maxFileSizeMb: field.max_file_size_mb ?? undefined,
        sortOrder: field.sort_order,
      })),
    })),
  };
}

async function createVacancyPipeline(
  db: SQLiteDatabase,
  vacancyId: string,
  companyId: string,
  createdAt: string,
) {
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM vacancy_pipelines WHERE vacancy_id = ?',
    [vacancyId],
  );

  if (existing) return;

  const template = await db.getFirstAsync<PipelineTemplateRow>(
    `SELECT * FROM pipeline_templates
     WHERE company_id = ? OR is_system = 1
     ORDER BY is_system ASC, created_at ASC
     LIMIT 1`,
    [companyId],
  );

  const templateId = template?.id ?? SYSTEM_PIPELINE_TEMPLATE_ID;
  let stages = await db.getAllAsync<PipelineStageRow>(
    `SELECT * FROM pipeline_template_stages
     WHERE template_id = ?
     ORDER BY sort_order ASC`,
    [templateId],
  );

  if (stages.length === 0) {
    stages = SEED_PIPELINE_STAGES.map((stage, index) => ({
      id: `pstage-${stage.key}`,
      template_id: templateId,
      name: stage.name,
      kind: stage.kind,
      sort_order: index,
    }));
  }

  await db.runAsync(
    `INSERT INTO vacancy_pipelines (id, vacancy_id, name, created_at)
     VALUES (?, ?, ?, ?)`,
    [
      `pipe-${vacancyId}`,
      vacancyId,
      template?.name ?? 'Standard hiring',
      createdAt,
    ],
  );

  for (const [index, stage] of stages.entries()) {
    await db.runAsync(
      `INSERT INTO vacancy_pipeline_stages (
        id, vacancy_id, name, kind, sort_order
      ) VALUES (?, ?, ?, ?, ?)`,
      [
        `vstage-${vacancyId}-${slugify(stage.name)}`,
        vacancyId,
        stage.name,
        stage.kind,
        index,
      ],
    );
  }
}

export async function getWorkspaceSnapshot(
  companyId = DEMO_COMPANY_ID,
): Promise<WorkspaceSnapshot> {
  const db = await getDatabase();
  const companyRow = await db.getFirstAsync<CompanyRow>(
    'SELECT * FROM companies WHERE id = ?',
    [companyId],
  );

  if (!companyRow) {
    throw new Error(`Company ${companyId} was not found.`);
  }

  const vacancyRows = await db.getAllAsync<VacancyRow>(
    `SELECT v.*, r.name AS role_name, c.name AS category_name
     FROM vacancies v
     LEFT JOIN job_roles r ON r.id = v.role_id
     LEFT JOIN job_categories c ON c.id = v.category_id
     WHERE v.company_id = ?
     ORDER BY v.created_at DESC`,
    [companyId],
  );

  const applicantRows = await loadApplicantRows(
    db,
    'a.vacancy_id IN (SELECT id FROM vacancies WHERE company_id = ?)',
    [companyId],
  );

  const subscription = await db.getFirstAsync<SubscriptionRow>(
    `SELECT * FROM subscriptions
     WHERE company_id = ? AND status = 'active'
     ORDER BY created_at DESC
     LIMIT 1`,
    [companyId],
  );

  const activePlan = subscription
    ? {
        id: planById(subscription.plan_id as PlanId).id,
        startedAt: subscription.started_at,
        expiresAt: subscription.expires_at ?? undefined,
      }
    : createActivePlanState(planById('team'));

  return {
    company: mapCompany(companyRow),
    vacancies: vacancyRows.map(mapVacancy),
    applicants: applicantRows.map(mapApplicant),
    activePlan,
  };
}

export async function getNotifications(
  companyId: string,
  recipientProfileId: string,
  limit = 100,
): Promise<InAppNotification[]> {
  if (!companyId.trim() || !recipientProfileId.trim()) return [];

  const db = await getDatabase();
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 1, 1), 200);
  const rows = await db.getAllAsync<NotificationRow>(
    `SELECT n.*
     FROM in_app_notifications n
     WHERE n.company_id = ?
       AND n.recipient_profile_id = ?
       AND EXISTS (
         SELECT 1 FROM company_members cm
         WHERE cm.company_id = n.company_id
           AND cm.profile_id = n.recipient_profile_id
       )
     ORDER BY n.created_at DESC, n.id DESC
     LIMIT ?`,
    [companyId, recipientProfileId, safeLimit],
  );

  return rows.map(mapInAppNotification);
}

export async function getUnreadNotificationCount(
  companyId: string,
  recipientProfileId: string,
): Promise<number> {
  if (!companyId.trim() || !recipientProfileId.trim()) return 0;

  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM in_app_notifications n
     WHERE n.company_id = ?
       AND n.recipient_profile_id = ?
       AND n.read_at IS NULL
       AND EXISTS (
         SELECT 1 FROM company_members cm
         WHERE cm.company_id = n.company_id
           AND cm.profile_id = n.recipient_profile_id
       )`,
    [companyId, recipientProfileId],
  );

  return row?.count ?? 0;
}

export type WorkspaceProfileInput = {
  id: string;
  name: string;
  email: string;
};

export async function ensureWorkspaceMembership(
  companyId: string,
  profile: WorkspaceProfileInput,
): Promise<void> {
  const db = await getDatabase();
  const profileId = profile.id.trim();
  const normalizedEmail = profile.email.trim().toLowerCase();

  if (!companyId.trim() || !profileId || !normalizedEmail) return;

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO profiles (id, name, email, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         email = excluded.email`,
      [profileId, profile.name.trim() || 'Recruiter', normalizedEmail, now],
    );

    const membership = await db.runAsync(
      `INSERT OR IGNORE INTO company_members (
        id, company_id, profile_id, role, created_at
      ) VALUES (?, ?, ?, 'recruiter', ?)`,
      [`member-${companyId}-${profileId}`, companyId, profileId, now],
    );

    if ((membership.changes ?? 0) === 0) return;

    const recipients = await db.getAllAsync<{ profile_id: string }>(
      `SELECT profile_id FROM company_members
       WHERE company_id = ?
         AND role IN ('owner', 'admin')
         AND profile_id != ?`,
      [companyId, profileId],
    );

    for (const recipient of recipients) {
      await insertNotification(db, {
        companyId,
        recipientProfileId: recipient.profile_id,
        type: 'team_member_joined',
        title: 'New team member joined',
        message: `${profile.name.trim() || 'A new teammate'} joined the workspace.`,
        eventKey: `team-member:${profileId}`,
        createdAt: now,
      });
    }
  });
}

export async function processVacancyDeadlineNotifications(
  companyId: string,
): Promise<void> {
  const db = await getDatabase();
  const now = new Date();
  const nowIso = now.toISOString();
  const closingSoonIso = new Date(
    now.getTime() + 7 * 24 * 60 * 60 * 1000,
  ).toISOString();

  await db.withTransactionAsync(async () => {
    const expired = await db.getAllAsync<{
      id: string;
      title: string;
      closes_at: string;
    }>(
      `SELECT id, title, closes_at
       FROM vacancies
       WHERE company_id = ? AND status = 'open'
         AND closes_at IS NOT NULL AND closes_at <= ?`,
      [companyId, nowIso],
    );

    for (const vacancy of expired) {
      await db.runAsync(
        `UPDATE vacancies SET status = 'closed', updated_at = ?
         WHERE id = ? AND company_id = ? AND status = 'open'`,
        [nowIso, vacancy.id, companyId],
      );

      const recipients = await db.getAllAsync<{ profile_id: string }>(
        'SELECT profile_id FROM company_members WHERE company_id = ?',
        [companyId],
      );

      for (const recipient of recipients) {
        await insertNotification(db, {
          companyId,
          recipientProfileId: recipient.profile_id,
          type: 'vacancy_closed',
          title: 'Vacancy closed',
          message: `${vacancy.title} reached its closing date.`,
          relatedVacancyId: vacancy.id,
          eventKey: `vacancy-closed:${vacancy.id}`,
          createdAt: nowIso,
        });
      }
    }

    const approaching = await db.getAllAsync<{
      id: string;
      title: string;
      closes_at: string;
    }>(
      `SELECT id, title, closes_at
       FROM vacancies
       WHERE company_id = ? AND status = 'open'
         AND closes_at IS NOT NULL
         AND closes_at > ? AND closes_at <= ?`,
      [companyId, nowIso, closingSoonIso],
    );

    for (const vacancy of approaching) {
      const recipients = await db.getAllAsync<{ profile_id: string }>(
        'SELECT profile_id FROM company_members WHERE company_id = ?',
        [companyId],
      );

      for (const recipient of recipients) {
        await insertNotification(db, {
          companyId,
          recipientProfileId: recipient.profile_id,
          type: 'vacancy_closing_soon',
          title: 'Vacancy closing soon',
          message: `${vacancy.title} closes soon.`,
          relatedVacancyId: vacancy.id,
          eventKey: `vacancy-closing-soon:${vacancy.id}:${vacancy.closes_at}`,
          createdAt: nowIso,
        });
      }
    }
  });
}

export async function createNotification(
  input: CreateNotificationInput,
): Promise<boolean> {
  const db = await getDatabase();
  const companyId = input.companyId.trim();
  const recipientProfileId = input.recipientProfileId.trim();
  const eventKey = input.eventKey.trim();

  if (!companyId || !recipientProfileId || !eventKey) return false;

  const member = await db.getFirstAsync<{ profile_id: string }>(
    `SELECT profile_id FROM company_members
     WHERE company_id = ? AND profile_id = ?`,
    [companyId, recipientProfileId],
  );
  if (!member) return false;

  const relatedVacancyId = input.relatedVacancyId?.trim() || null;
  const relatedApplicationId = input.relatedApplicationId?.trim() || null;

  if (relatedVacancyId) {
    const vacancy = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM vacancies WHERE id = ? AND company_id = ?',
      [relatedVacancyId, companyId],
    );
    if (!vacancy) return false;
  }

  if (relatedApplicationId) {
    const application = await db.getFirstAsync<{ vacancy_id: string }>(
      `SELECT a.vacancy_id
       FROM applications a
       JOIN vacancies v ON v.id = a.vacancy_id
       WHERE a.id = ? AND v.company_id = ?`,
      [relatedApplicationId, companyId],
    );
    if (!application) return false;
    if (
      relatedVacancyId &&
      relatedVacancyId !== application.vacancy_id
    ) {
      return false;
    }
  }

  return insertNotification(db, {
    ...input,
    companyId,
    recipientProfileId,
    eventKey,
    relatedVacancyId,
    relatedApplicationId,
  });
}

export async function markNotificationRead(
  notificationId: string,
  companyId: string,
  recipientProfileId: string,
): Promise<boolean> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `UPDATE in_app_notifications
     SET read_at = COALESCE(read_at, ?)
     WHERE id = ? AND company_id = ? AND recipient_profile_id = ?
       AND EXISTS (
         SELECT 1 FROM company_members cm
         WHERE cm.company_id = ? AND cm.profile_id = ?
       )`,
    [
      new Date().toISOString(),
      notificationId,
      companyId,
      recipientProfileId,
      companyId,
      recipientProfileId,
    ],
  );

  return result.changes > 0;
}

export async function markAllNotificationsRead(
  companyId: string,
  recipientProfileId: string,
): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `UPDATE in_app_notifications
     SET read_at = ?
     WHERE company_id = ? AND recipient_profile_id = ? AND read_at IS NULL
       AND EXISTS (
         SELECT 1 FROM company_members cm
         WHERE cm.company_id = ? AND cm.profile_id = ?
       )`,
    [
      new Date().toISOString(),
      companyId,
      recipientProfileId,
      companyId,
      recipientProfileId,
    ],
  );

  return result.changes;
}

export async function getNotificationDestination(
  notificationId: string,
  companyId: string,
  recipientProfileId: string,
): Promise<NotificationDestination | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    vacancy_id: string | null;
    application_id: string | null;
  }>(
    `SELECT v.id AS vacancy_id, a.id AS application_id
     FROM in_app_notifications n
     JOIN company_members cm
       ON cm.company_id = n.company_id
      AND cm.profile_id = n.recipient_profile_id
     LEFT JOIN vacancies v
       ON v.id = n.related_vacancy_id
      AND v.company_id = n.company_id
     LEFT JOIN applications a
       ON a.id = n.related_application_id
      AND a.vacancy_id = v.id
     WHERE n.id = ?
       AND n.company_id = ?
       AND n.recipient_profile_id = ?`,
    [notificationId, companyId, recipientProfileId],
  );

  return row
    ? { vacancyId: row.vacancy_id, applicationId: row.application_id }
    : null;
}

export async function updateCompanyProfile(
  companyId: string,
  profile: CompanyProfile,
): Promise<CompanyProfile> {
  const db = await getDatabase();

  await db.runAsync(
    `UPDATE companies
     SET name = ?, industry = ?, location = ?, website = ?, hiring_link = ?,
         about = ?, vision = ?
     WHERE id = ?`,
    [
      profile.name,
      profile.industry,
      profile.location,
      profile.website,
      profile.hiringLink,
      profile.about,
      profile.vision,
      companyId,
    ],
  );

  const row = await db.getFirstAsync<CompanyRow>(
    'SELECT * FROM companies WHERE id = ?',
    [companyId],
  );

  if (!row) {
    throw new Error(`Company ${companyId} was not found.`);
  }

  return mapCompany(row);
}

export async function insertVacancy(
  input: CreateVacancyInput,
): Promise<Vacancy> {
  const db = await getDatabase();
  const { id, companyId, draft, publish } = input;
  const now = new Date().toISOString();
  const defaults = DEPARTMENT_ROLE_DEFAULTS[
    draft.department.trim().toLowerCase()
  ] ?? {
    categoryId: 'cat-creative',
    roleId: 'role-product-designer',
  };
  const roleId = draft.roleId ?? defaults.roleId;
  const categoryId =
    draft.categoryId ??
    (draft.roleId ? ROLE_CATEGORY_MAP[draft.roleId] : undefined) ??
    defaults.categoryId;
  const templateId = `tpl-${roleId}`;
  const slug = `${slugify(draft.title)}-${id.slice(0, 6)}`;
  const status: VacancyStatus = publish ? 'open' : 'draft';
  const closesAt = publish ? addDays(now, 14) : null;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO vacancies (
        id, company_id, category_id, role_id, title, department, location,
        employment_type, status, description, salary, slug, form_version_id,
        closes_at, created_at, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        companyId,
        categoryId,
        roleId,
        draft.title,
        draft.department,
        draft.location,
        draft.type,
        status,
        draft.description,
        draft.salary ?? null,
        slug,
        null,
        closesAt,
        now,
        now,
        publish ? now : null,
      ],
    );

    const definition = await loadFormDefinitionFromDb(db, roleId, templateId);
    const formVersionId = `form-${id}-v1`;

    await db.runAsync(
      `INSERT INTO vacancy_form_versions (
        id, vacancy_id, template_id, version_number, definition,
        created_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        formVersionId,
        id,
        templateId,
        1,
        JSON.stringify(definition),
        now,
        publish ? now : null,
      ],
    );

    await db.runAsync(
      'UPDATE vacancies SET form_version_id = ? WHERE id = ?',
      [formVersionId, id],
    );

    await createVacancyPipeline(db, id, companyId, now);

    await db.runAsync(
      `INSERT INTO activity_logs (
        id, company_id, vacancy_id, application_id, actor_profile_id,
        type, description, metadata, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `log-${id}-created`,
        companyId,
        id,
        null,
        DEMO_PROFILE_ID,
        publish ? 'vacancy_published' : 'vacancy_drafted',
        `${publish ? 'Published' : 'Drafted'} vacancy: ${draft.title}`,
        null,
        now,
      ],
    );

  });

  return mapVacancy(await getVacancyRow(db, id));
}

export async function updateVacancyRecord(
  id: string,
  draft: VacancyDraft,
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE vacancies SET
        title = ?, department = ?, location = ?, employment_type = ?,
        description = ?, salary = ?, category_id = COALESCE(?, category_id),
        role_id = COALESCE(?, role_id), updated_at = ?
       WHERE id = ?`,
      [
        draft.title,
        draft.department,
        draft.location,
        draft.type,
        draft.description,
        draft.salary ?? null,
        draft.categoryId ?? null,
        draft.roleId ?? null,
        now,
        id,
      ],
    );

    await db.runAsync(
      `INSERT INTO activity_logs (
        id, company_id, vacancy_id, application_id, actor_profile_id,
        type, description, metadata, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `log-${id}-updated-${Crypto.randomUUID()}`,
        DEMO_COMPANY_ID,
        id,
        null,
        DEMO_PROFILE_ID,
        'vacancy_updated',
        `Vacancy updated: ${draft.title}`,
        null,
        now,
      ],
    );
  });
}

export async function archiveVacancy(
  id: string,
  companyId: string,
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const vacancy = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM vacancies WHERE id = ? AND company_id = ?',
      [id, companyId],
    );

    if (!vacancy) throw new Error('This vacancy could not be found.');

    await db.runAsync(
      `UPDATE vacancies SET status = 'closed', updated_at = ?
       WHERE id = ? AND company_id = ?`,
      [now, id, companyId],
    );

    await db.runAsync(
      `INSERT INTO activity_logs (
        id, company_id, vacancy_id, application_id, actor_profile_id,
        type, description, metadata, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `log-${id}-archived-${Crypto.randomUUID()}`,
        companyId,
        id,
        null,
        DEMO_PROFILE_ID,
        'vacancy_closed',
        'Vacancy archived while applications and history remain available',
        null,
        now,
      ],
    );
  });
}

export async function deleteVacancy(
  id: string,
  companyId: string,
): Promise<void> {
  const db = await getDatabase();
  const vacancy = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM vacancies WHERE id = ? AND company_id = ?',
    [id, companyId],
  );

  if (!vacancy) throw new Error('This vacancy could not be found.');

  const documents = await db.getAllAsync<{ storage_path: string }>(
    `SELECT ad.storage_path
     FROM application_documents ad
     JOIN applications a ON a.id = ad.application_id
     WHERE a.vacancy_id = ?`,
    [id],
  );

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'DELETE FROM vacancies WHERE id = ? AND company_id = ?',
      [id, companyId],
    );
  });

  for (const document of documents) {
    const value = document.storage_path?.trim();
    if (!value) continue;

    if (!value.startsWith('file://') && !value.startsWith('/')) continue;

    try {
      const file = new File(value);
      if (file.exists) file.delete();
    } catch {
      // Database deletion remains authoritative if a file is already missing.
    }
  }
}

export async function updateVacancyStatus(
  id: string,
  status: VacancyStatus,
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const current = await db.getFirstAsync<{
    status: VacancyStatus;
    published_at: string | null;
    company_id: string;
    title: string;
  }>(
    `SELECT status, published_at, company_id, title
     FROM vacancies WHERE id = ?`,
    [id],
  );

  if (!current) return;

  const publishedAt =
    current.published_at ?? (status === 'open' ? now : null);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE vacancies SET
        status = ?, published_at = ?, updated_at = ?
       WHERE id = ?`,
      [status, publishedAt, now, id],
    );

    await db.runAsync(
      `INSERT INTO activity_logs (
        id, company_id, vacancy_id, application_id, actor_profile_id,
        type, description, metadata, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `log-${id}-${status}-${Crypto.randomUUID()}`,
        current.company_id,
        id,
        null,
        DEMO_PROFILE_ID,
        `vacancy_${status}`,
        `${ACTIVITY_DESCRIPTION_BY_STATUS[status]}: ${current.title}`,
        null,
        now,
      ],
    );

    if (status === 'closed' && current.status !== 'closed') {
      const recipients = await db.getAllAsync<{ profile_id: string }>(
        'SELECT profile_id FROM company_members WHERE company_id = ?',
        [current.company_id],
      );

      for (const recipient of recipients) {
        await insertNotification(db, {
          companyId: current.company_id,
          recipientProfileId: recipient.profile_id,
          type: 'vacancy_closed',
          title: 'Vacancy closed',
          message: `${current.title} is now closed.`,
          relatedVacancyId: id,
          eventKey: `vacancy-closed:${id}`,
          createdAt: now,
        });
      }
    }
  });
}

type ApplicationStageContext = {
  vacancy_id: string;
  stage_id: string;
  company_id: string;
  full_name: string;
};

type ApplicationActivityRow = {
  id: string;
  type: string;
  from_stage_name: string | null;
  to_stage_name: string | null;
  note: string | null;
  created_at: string;
};

function mapInAppNotification(row: NotificationRow): InAppNotification {
  return {
    id: row.id,
    companyId: row.company_id,
    recipientProfileId: row.recipient_profile_id,
    type: row.type,
    title: row.title,
    message: row.message,
    relatedVacancyId: row.related_vacancy_id,
    relatedApplicationId: row.related_application_id,
    eventKey: row.event_key,
    metadata: row.metadata,
    createdAt: row.created_at,
    readAt: row.read_at,
  };
}

async function insertNotification(
  db: SQLiteDatabase,
  input: NotificationInsert,
): Promise<boolean> {
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO in_app_notifications (
      id, company_id, recipient_profile_id, type, title, message,
      related_vacancy_id, related_application_id, event_key, metadata,
      created_at, read_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      `notification-${Crypto.randomUUID()}`,
      input.companyId,
      input.recipientProfileId,
      input.type,
      input.title.trim(),
      input.message.trim(),
      input.relatedVacancyId ?? null,
      input.relatedApplicationId ?? null,
      input.eventKey,
      input.metadata ?? null,
      input.createdAt ?? new Date().toISOString(),
    ],
  );

  return result.changes > 0;
}

function mapApplicationActivity(
  row: ApplicationActivityRow,
): ApplicationActivity {
  return {
    id: row.id,
    type: row.type as ApplicationActivityType,
    fromStageName: row.from_stage_name,
    toStageName: row.to_stage_name,
    note: row.note,
    createdAt: row.created_at,
  };
}

async function loadApplicationStageContext(
  db: SQLiteDatabase,
  id: string,
): Promise<ApplicationStageContext | null> {
  return db.getFirstAsync<ApplicationStageContext>(
    `SELECT a.vacancy_id, a.stage_id, v.company_id, c.full_name
     FROM applications a
     JOIN vacancies v ON v.id = a.vacancy_id
     JOIN candidates c ON c.id = a.candidate_id
     WHERE a.id = ?`,
    [id],
  );
}

async function moveApplicationToStage(
  db: SQLiteDatabase,
  id: string,
  application: ApplicationStageContext,
  target: { id: string; name: string },
): Promise<void> {
  if (target.id === application.stage_id) return;

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE applications SET stage_id = ?, updated_at = ? WHERE id = ?',
      [target.id, now, id],
    );

    await db.runAsync(
      `INSERT INTO application_activity (
        id, application_id, type, from_stage_id, to_stage_id, note,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        `app-activity-${Crypto.randomUUID()}`,
        id,
        'stage_changed',
        application.stage_id,
        target.id,
        `Moved to ${target.name}`,
        now,
      ],
    );

    await db.runAsync(
      `INSERT INTO activity_logs (
        id, company_id, vacancy_id, application_id, actor_profile_id,
        type, description, metadata, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `log-${id}-stage-${Crypto.randomUUID()}`,
        application.company_id,
        application.vacancy_id,
        id,
        DEMO_PROFILE_ID,
        'application_stage_changed',
        `${application.full_name} moved to ${target.name}`,
        JSON.stringify({
          fromStageId: application.stage_id,
          toStageId: target.id,
        }),
        now,
      ],
    );
  });
}

export async function updateApplicationStage(
  id: string,
  stage: ApplicantStage,
): Promise<void> {
  const db = await getDatabase();
  const application = await loadApplicationStageContext(db, id);

  if (!application) return;

  const targetName = STAGE_NAME_BY_APPLICANT_STAGE[stage];
  let target = await db.getFirstAsync<{ id: string; name: string }>(
    `SELECT id, name FROM vacancy_pipeline_stages
     WHERE vacancy_id = ? AND name = ? AND is_archived = 0
     LIMIT 1`,
    [application.vacancy_id, targetName],
  );

  if (!target && stage === 'rejected') {
    target = await db.getFirstAsync<{ id: string; name: string }>(
      `SELECT id, name FROM vacancy_pipeline_stages
       WHERE vacancy_id = ? AND kind = 'rejected' AND is_archived = 0
       LIMIT 1`,
      [application.vacancy_id],
    );
  }

  if (!target) {
    target = await db.getFirstAsync<{ id: string; name: string }>(
      `SELECT id, name FROM vacancy_pipeline_stages
       WHERE vacancy_id = ? AND kind = 'active' AND is_archived = 0
       ORDER BY sort_order ASC
       LIMIT 1`,
      [application.vacancy_id],
    );
  }

  if (!target) return;

  await moveApplicationToStage(db, id, application, target);
}

export async function updateApplicationStageById(
  id: string,
  stageId: string,
): Promise<void> {
  const db = await getDatabase();
  const application = await loadApplicationStageContext(db, id);

  if (!application) return;

  const target = await db.getFirstAsync<{ id: string; name: string }>(
    `SELECT id, name FROM vacancy_pipeline_stages
     WHERE id = ? AND vacancy_id = ? AND is_archived = 0
     LIMIT 1`,
    [stageId, application.vacancy_id],
  );

  if (!target) return;

  await moveApplicationToStage(db, id, application, target);
}

const MAX_APPLICATION_NOTE_LENGTH = 2000;

export async function getApplicationActivity(
  applicationId: string,
): Promise<ApplicationActivity[]> {
  const id = applicationId.trim();

  if (!id) return [];

  const db = await getDatabase();
  const rows = await db.getAllAsync<ApplicationActivityRow>(
    `SELECT
       aa.id,
       aa.type,
       previous_stage.name AS from_stage_name,
       next_stage.name AS to_stage_name,
       aa.note,
       aa.created_at
     FROM application_activity aa
     LEFT JOIN vacancy_pipeline_stages previous_stage
       ON previous_stage.id = aa.from_stage_id
     LEFT JOIN vacancy_pipeline_stages next_stage
       ON next_stage.id = aa.to_stage_id
     WHERE aa.application_id = ?
     ORDER BY aa.created_at DESC, aa.id DESC`,
    [id],
  );

  return rows.map(mapApplicationActivity);
}

export async function addApplicationNote(
  applicationId: string,
  note: string,
): Promise<ApplicationActivity> {
  const id = applicationId.trim();
  const body = note.trim();

  if (!id) {
    throw new Error('This application could not be found.');
  }

  if (!body) {
    throw new Error('Write a note before saving.');
  }

  if (body.length > MAX_APPLICATION_NOTE_LENGTH) {
    throw new Error(
      `Notes cannot be longer than ${MAX_APPLICATION_NOTE_LENGTH} characters.`,
    );
  }

  const db = await getDatabase();
  const activityId = `app-activity-${Crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const application = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM applications WHERE id = ?',
      [id],
    );

    if (!application) {
      throw new Error('This application could not be found.');
    }

    await db.runAsync(
      `INSERT INTO application_activity (
        id, application_id, type, from_stage_id, to_stage_id, note,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [activityId, id, 'note', null, null, body, now],
    );
  });

  return {
    id: activityId,
    type: 'note',
    fromStageName: null,
    toStageName: null,
    note: body,
    createdAt: now,
  };
}

/**
 * Reads the full application as the candidate submitted it: every question on
 * the immutable form version, in form order, with the stored value next to it.
 * Answers and documents that no longer belong to a known field are still
 * returned so nothing the candidate provided is ever silently dropped.
 */
export async function getApplicationSubmission(
  applicationId: string,
): Promise<ApplicationSubmission | null> {
  const id = applicationId.trim();

  if (!id) return null;

  const db = await getDatabase();
  const application = await db.getFirstAsync<ApplicationSubmissionRow>(
    `SELECT id, vacancy_id, submitted_at, cover_note, form_version_id
     FROM applications
     WHERE id = ?`,
    [id],
  );

  if (!application) return null;

  let formVersion = application.form_version_id
    ? await db.getFirstAsync<FormVersionDefinitionRow>(
        `SELECT id, version_number, definition
         FROM vacancy_form_versions
         WHERE id = ? AND vacancy_id = ?`,
        [application.form_version_id, application.vacancy_id],
      )
    : null;

  // Only legacy or orphaned links need a fallback. Never borrow a form first
  // published after this application arrived: stored answer labels and types
  // are more faithful than inventing history from a newer vacancy form.
  if (!formVersion) {
    formVersion = await db.getFirstAsync<FormVersionDefinitionRow>(
      `SELECT id, version_number, definition
       FROM vacancy_form_versions
       WHERE vacancy_id = ?
         AND COALESCE(published_at, created_at) <= ?
       ORDER BY version_number DESC
       LIMIT 1`,
      [application.vacancy_id, application.submitted_at],
    );
  }

  const [answerRows, documentRows] = await Promise.all([
    db.getAllAsync<ApplicationAnswerRow>(
      `SELECT id, field_id, field_label, field_type, value, created_at
       FROM application_answers
       WHERE application_id = ?
       ORDER BY created_at ASC, id ASC`,
      [id],
    ),
    db.getAllAsync<ApplicationDocumentRow>(
      `SELECT id, field_id, file_name, file_type, file_size, storage_path,
              created_at
       FROM application_documents
       WHERE application_id = ?
       ORDER BY created_at ASC, id ASC`,
      [id],
    ),
  ]);

  const definition = parseStoredFormDefinition(formVersion?.definition ?? null);

  return buildApplicationSubmission({
    applicationId: application.id,
    formVersionId: formVersion?.id ?? null,
    formVersionNumber: formVersion?.version_number ?? null,
    submittedAt: application.submitted_at,
    coverNote: application.cover_note,
    definition,
    answers: answerRows.map((row) => ({
      id: row.id,
      fieldId: row.field_id,
      fieldLabel: row.field_label,
      fieldType: row.field_type,
      value: row.value,
    })),
    documents: documentRows.map((row) => ({
      id: row.id,
      fieldId: row.field_id,
      fileName: row.file_name,
      fileType: row.file_type,
      fileSize: row.file_size,
      storagePath: row.storage_path ?? '',
    })),
  });
}

export async function saveActivePlan(
  companyId: string,
  plan: Plan,
): Promise<ActivePlanState> {
  const db = await getDatabase();
  const state = createActivePlanState(plan);
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE subscriptions SET status = 'cancelled'
       WHERE company_id = ? AND status = 'active'`,
      [companyId],
    );

    await db.runAsync(
      `INSERT INTO subscriptions (
        id, company_id, plan_id, status, started_at, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        `sub-${Crypto.randomUUID()}`,
        companyId,
        plan.id,
        'active',
        state.startedAt,
        state.expiresAt ?? null,
        now,
      ],
    );
  });

  return state;
}

export async function getJobCategoriesWithRoles(): Promise<
  (JobCategory & { roles: JobRole[] })[]
> {
  const db = await getDatabase();
  const categories = await db.getAllAsync<JobCategoryRow>(
    'SELECT * FROM job_categories ORDER BY sort_order ASC',
  );
  const roles = await db.getAllAsync<JobRoleRow>(
    'SELECT * FROM job_roles ORDER BY sort_order ASC',
  );

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    sortOrder: category.sort_order,
    roles: roles
      .filter((role) => role.category_id === category.id)
      .map((role) => ({
        id: role.id,
        categoryId: role.category_id,
        name: role.name,
        slug: role.slug,
        sortOrder: role.sort_order,
      })),
  }));
}

export async function getRoleFormTemplate(
  roleId: string,
): Promise<RoleFormTemplate | null> {
  const db = await getDatabase();
  const template = await db.getFirstAsync<FormTemplateRow>(
    `SELECT * FROM form_templates
     WHERE role_id = ?
     ORDER BY is_system ASC, created_at ASC
     LIMIT 1`,
    [roleId],
  );

  if (!template) return null;

  return {
    id: template.id,
    name: template.name,
    description: template.description ?? undefined,
    definition: await loadFormDefinitionFromDb(db, roleId, template.id),
  };
}

export async function getVacancyFormVersion(
  vacancyId: string,
): Promise<VacancyFormVersion | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<VacancyFormVersionRow>(
    `SELECT * FROM vacancy_form_versions
     WHERE vacancy_id = ?
     ORDER BY version_number DESC
     LIMIT 1`,
    [vacancyId],
  );

  if (!row) return null;

  return {
    id: row.id,
    versionNumber: row.version_number,
    definition: JSON.parse(row.definition) as FormDefinition,
    createdAt: row.created_at,
    publishedAt: row.published_at ?? undefined,
  };
}

export async function getPublicVacancyApplication(
  vacancySlug: string,
): Promise<PublicVacancyApplication | null> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const vacancyRow = await db.getFirstAsync<VacancyRow & { company_name: string }>(
    `SELECT v.*, c.name AS company_name
     FROM vacancies v
     JOIN companies c ON c.id = v.company_id
     WHERE v.slug = ? AND v.status = 'open'
       AND (v.closes_at IS NULL OR v.closes_at > ?)`,
    [vacancySlug, now],
  );

  if (!vacancyRow) return null;

  const formRow = await db.getFirstAsync<VacancyFormVersionRow>(
    `SELECT * FROM vacancy_form_versions
     WHERE vacancy_id = ?
     ORDER BY version_number DESC
     LIMIT 1`,
    [vacancyRow.id],
  );

  if (!formRow) return null;

  const form: VacancyFormVersion = {
    id: formRow.id,
    versionNumber: formRow.version_number,
    definition: JSON.parse(formRow.definition) as FormDefinition,
    createdAt: formRow.created_at,
    publishedAt: formRow.published_at ?? undefined,
  };

  const vacancy = mapVacancy(vacancyRow);

  return {
    vacancy,
    companyName: vacancyRow.company_name,
    form,
  };
}

export async function publishVacancyFormVersion(
  vacancyId: string,
  definition: FormDefinition,
  templateId?: string,
): Promise<VacancyFormVersion> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const latest = await db.getFirstAsync<{ version_number: number | null }>(
    `SELECT MAX(version_number) AS version_number
     FROM vacancy_form_versions
     WHERE vacancy_id = ?`,
    [vacancyId],
  );
  const versionNumber = (latest?.version_number ?? 0) + 1;
  const id = `form-${vacancyId}-v${versionNumber}`;
  const nextDefinition: FormDefinition = {
    ...definition,
    version: versionNumber,
  };
  const resolvedTemplateId =
    templateId && templateId.startsWith('tpl-') ? templateId : null;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO vacancy_form_versions (
        id, vacancy_id, template_id, version_number, definition,
        created_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        vacancyId,
        resolvedTemplateId,
        versionNumber,
        JSON.stringify(nextDefinition),
        now,
        now,
      ],
    );

    await db.runAsync(
      'UPDATE vacancies SET form_version_id = ?, updated_at = ? WHERE id = ?',
      [id, now, vacancyId],
    );

    const vacancy = await db.getFirstAsync<{
      company_id: string;
      title: string;
    }>('SELECT company_id, title FROM vacancies WHERE id = ?', [vacancyId]);

    if (vacancy) {
      await db.runAsync(
        `INSERT INTO activity_logs (
          id, company_id, vacancy_id, application_id, actor_profile_id,
          type, description, metadata, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `log-${vacancyId}-form-${Crypto.randomUUID()}`,
          vacancy.company_id,
          vacancyId,
          null,
          DEMO_PROFILE_ID,
          'form_published',
          `Application form v${versionNumber} published for ${vacancy.title}`,
          JSON.stringify({ versionNumber, formVersionId: id }),
          now,
        ],
      );
    }
  });

  return {
    id,
    versionNumber,
    definition: nextDefinition,
    createdAt: now,
    publishedAt: now,
  };
}

export async function getVacancyPipeline(
  vacancyId: string,
): Promise<VacancyPipeline | null> {
  const db = await getDatabase();
  const pipeline = await db.getFirstAsync<{ id: string; name: string }>(
    'SELECT id, name FROM vacancy_pipelines WHERE vacancy_id = ?',
    [vacancyId],
  );

  if (!pipeline) return null;

  const stages = await db.getAllAsync<{
    id: string;
    name: string;
    kind: PipelineStageKind;
    sort_order: number;
  }>(
    `SELECT id, name, kind, sort_order
     FROM vacancy_pipeline_stages
     WHERE vacancy_id = ?
      AND is_archived = 0
     ORDER BY sort_order ASC`,
    [vacancyId],
  );

  return {
    id: pipeline.id,
    name: pipeline.name,
    stages: stages.map((stage) => ({
      id: stage.id,
      name: stage.name,
      kind: stage.kind,
      sortOrder: stage.sort_order,
    })),
  };
}


export async function createVacancyPipelineStage(
  vacancyId: string,
  name: string,
): Promise<PipelineStage> {
  const db = await getDatabase();
  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error('Enter a name for this stage.');
  }

  if (trimmedName.length > 60) {
    throw new Error('Stage names cannot exceed 60 characters.');
  }

  let createdStage!: PipelineStage;

  await db.withTransactionAsync(async () => {
    // Verify that this vacancy has a pipeline.
    const pipeline = await db.getFirstAsync<{ id: string }>(
      `SELECT id
       FROM vacancy_pipelines
       WHERE vacancy_id = ?
       LIMIT 1`,
      [vacancyId],
    );

    if (!pipeline) {
      throw new Error('This vacancy does not have a recruitment pipeline.');
    }

    // Prevent duplicate names, ignoring case and surrounding whitespace.
    const duplicate = await db.getFirstAsync<{ id: string }>(
      `SELECT id
       FROM vacancy_pipeline_stages
       WHERE vacancy_id = ?
         AND is_archived = 0
         AND LOWER(TRIM(name)) = LOWER(?)
       LIMIT 1`,
      [vacancyId, trimmedName],
    );

    if (duplicate) {
      throw new Error('A stage with this name already exists.');
    }

    // Place the new stage at the end of the pipeline.
    const position = await db.getFirstAsync<{
      next_sort_order: number;
    }>(
      `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort_order
       FROM vacancy_pipeline_stages
       WHERE vacancy_id = ?
         AND is_archived = 0`,
      [vacancyId],
    );

    const sortOrder = position?.next_sort_order ?? 0;
    const id = `vstage-${Crypto.randomUUID()}`;

    await db.runAsync(
      `INSERT INTO vacancy_pipeline_stages (
        id,
        vacancy_id,
        name,
        kind,
        sort_order
      ) VALUES (?, ?, ?, ?, ?)`,
      [id, vacancyId, trimmedName, 'active', sortOrder],
    );

    createdStage = {
      id,
      name: trimmedName,
      kind: 'active',
      sortOrder,
    };
  });

  return createdStage;
}

export async function archiveVacancyPipelineStage(
  vacancyId: string,
  stageId: string,
): Promise<void> {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    // Confirm the stage belongs to this vacancy and is not already archived.
    const stage = await db.getFirstAsync<{
      id: string;
      name: string;
      kind: PipelineStageKind;
    }>(
      `SELECT id, name, kind
       FROM vacancy_pipeline_stages
       WHERE id = ? AND vacancy_id = ? AND is_archived = 0
       LIMIT 1`,
      [stageId, vacancyId],
    );

    if (!stage) {
      throw new Error(
        'This pipeline stage could not be found or is already archived.',
      );
    }

    // Never archive a stage that still contains applicants.
    const applications = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count
       FROM applications
       WHERE stage_id = ?`,
      [stageId],
    );

    if ((applications?.count ?? 0) > 0) {
      throw new Error(
        `Move all applicants out of "${stage.name}" before archiving it.`,
      );
    }

    // A vacancy must always retain at least one active stage.
    const remainingActiveStages = await db.getFirstAsync<{
      count: number;
    }>(
      `SELECT COUNT(*) AS count
       FROM vacancy_pipeline_stages
       WHERE vacancy_id = ?
         AND kind = 'active'
         AND is_archived = 0
         AND id != ?`,
      [vacancyId, stageId],
    );

    if ((remainingActiveStages?.count ?? 0) === 0) {
      throw new Error(
        'A recruitment pipeline must have at least one active stage.',
      );
    }

    // Soft-delete: preserve the stage and its historical references.
    await db.runAsync(
      `UPDATE vacancy_pipeline_stages
       SET is_archived = 1
       WHERE id = ? AND vacancy_id = ? AND is_archived = 0`,
      [stageId, vacancyId],
    );
  });
}

export async function getApplicationsForVacancy(
  vacancyId: string,
): Promise<Applicant[]> {
  const db = await getDatabase();
  const rows = await loadApplicantRows(db, 'a.vacancy_id = ?', [vacancyId]);

  return rows.map(mapApplicant);
}

function validateRequiredAnswers(
  definition: FormDefinition,
  answers: { fieldId: string; value: string }[],
  documents: { fieldId?: string }[],
) {
  const answerMap = new Map(
    answers
      .filter((answer) => answer.value.trim().length > 0)
      .map((answer) => [answer.fieldId, answer.value]),
  );
  const documentFields = new Set(
    documents
      .map((document) => document.fieldId)
      .filter((fieldId): fieldId is string => Boolean(fieldId)),
  );
  const missing: string[] = [];

  for (const section of definition.sections) {
    for (const field of section.fields) {
      if (!field.required) continue;

      if (field.type === 'file_upload') {
        if (!documentFields.has(field.id)) {
          missing.push(field.label);
        }
        continue;
      }

      if (!answerMap.has(field.id)) {
        missing.push(field.label);
      }
    }
  }

  if (missing.length > 0) {
    throw new Error(`Please complete: ${missing.join(', ')}.`);
  }
}

export async function getCandidateProfileMappings(
  companyId: string,
): Promise<CandidateProfileMapping[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    company_id: string;
    form_field_id: string;
    candidate_field: CandidateProfileField;
    created_at: string;
  }>(
    `SELECT id, company_id, form_field_id, candidate_field, created_at
     FROM candidate_profile_mappings
     WHERE company_id = ?
     ORDER BY created_at ASC, form_field_id ASC`,
    [companyId],
  );

  return rows.map((row) => ({
    id: row.id,
    companyId: row.company_id,
    formFieldId: row.form_field_id,
    candidateField: row.candidate_field,
    createdAt: row.created_at,
  }));
}

export async function saveCandidateProfileMappings(
  companyId: string,
  mappings: ProfileMappingInput[],
): Promise<CandidateProfileMapping[]> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'DELETE FROM candidate_profile_mappings WHERE company_id = ?',
      [companyId],
    );

    for (const mapping of mappings) {
      if (!mapping.formFieldId.trim()) continue;

      await db.runAsync(
        `INSERT INTO candidate_profile_mappings (
          id, company_id, form_field_id, candidate_field, created_at
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          `profile-map-${Crypto.randomUUID()}`,
          companyId,
          mapping.formFieldId,
          mapping.candidateField,
          now,
        ],
      );
    }
  });

  return getCandidateProfileMappings(companyId);
}

export async function createApplication(
  input: CreateApplicationInput,
): Promise<CreateApplicationResult> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const vacancy = await db.getFirstAsync<VacancyRow>(
    `SELECT * FROM vacancies
     WHERE slug = ? AND status = 'open'
       AND (closes_at IS NULL OR closes_at > ?)`,
    [input.vacancySlug, now],
  );

  if (!vacancy) {
    throw new Error('This vacancy is not accepting applications.');
  }

  const formVersion = await db.getFirstAsync<VacancyFormVersionRow>(
    `SELECT * FROM vacancy_form_versions
     WHERE vacancy_id = ?
     ORDER BY version_number DESC
     LIMIT 1`,
    [vacancy.id],
  );

  if (!formVersion) {
    throw new Error('This vacancy has no application form configured.');
  }

  const definition = JSON.parse(formVersion.definition) as FormDefinition;
  const fieldsById = new Map<string, FormFieldDefinition>();
  for (const section of definition.sections) {
    for (const field of section.fields) {
      fieldsById.set(field.id, field);
    }
  }

  validateRequiredAnswers(definition, input.answers, input.documents ?? []);

  const stage = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM vacancy_pipeline_stages
     WHERE vacancy_id = ? AND is_archived = 0
     ORDER BY sort_order ASC
     LIMIT 1`,
    [vacancy.id],
  );

  if (!stage) {
    throw new Error('This vacancy has no recruitment pipeline configured.');
  }

  const answerValues = new Map(
    input.answers.map((answer) => [answer.fieldId, answer.value.trim()]),
  );
  const explicitMappings = await getCandidateProfileMappings(vacancy.company_id);
  const mappedValue = (candidateField: CandidateProfileField) => {
    const mapping = explicitMappings.find(
      (item) => item.candidateField === candidateField,
    );
    if (!mapping) return undefined;
    const value = answerValues.get(mapping.formFieldId)?.trim();
    return value || undefined;
  };
  const findAnswer = (patterns: RegExp[]) => {
    for (const section of definition.sections) {
      for (const field of section.fields) {
        const label = field.label.trim().toLowerCase();
        if (patterns.some((pattern) => pattern.test(label))) {
          const value = answerValues.get(field.id)?.trim();
          if (value) return value;
        }
      }
    }
    return undefined;
  };

  const profileFullName =
    mappedValue('full_name') ??
    findAnswer([/\b(full ?name|name)\b/i]) ??
    input.candidate.fullName;
  const profileEmail =
    mappedValue('email') ??
    findAnswer([/\b(e-?mail|email address)\b/i]) ??
    input.candidate.email;
  const profilePhone =
    mappedValue('phone') ??
    findAnswer([/\b(phone|mobile|telephone)\b/i]) ??
    input.candidate.phone;
  const profileLocation =
    mappedValue('location') ??
    findAnswer([/\b(location|city|country|address)\b/i]) ??
    input.candidate.location;
  const profileHeadline =
    mappedValue('headline') ??
    findAnswer([/\b(headline|professional title|current role)\b/i]) ??
    input.candidate.headline;
  const experienceText =
    mappedValue('experience_years') ??
    findAnswer([/\b(years of experience|experience years|experience)\b/i]);
  const parsedExperience = experienceText
    ? Number.parseInt(experienceText, 10)
    : undefined;
  const profileExperience =
    parsedExperience !== undefined && Number.isFinite(parsedExperience)
      ? parsedExperience
      : input.candidate.experienceYears;
  const profileSkills =
    ((mappedValue('skills') ??
      findAnswer([/\b(skills|specialities|specialties|expertise)\b/i]))
      ?.split(/[,;\n]+/)
      .map((skill) => skill.trim())
      .filter(Boolean) ?? input.candidate.skills ?? []);

  const normalizedEmail = profileEmail.trim().toLowerCase();
  let candidateId: string;

  const existingCandidate = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM candidates
     WHERE company_id = ? AND email = ?`,
    [vacancy.company_id, normalizedEmail],
  );

  if (existingCandidate) {
    candidateId = existingCandidate.id;

    await db.runAsync(
      `UPDATE candidates SET
        full_name = ?, phone = ?, location = ?, headline = ?,
        experience_years = ?, skills = ?
       WHERE id = ?`,
      [
        profileFullName,
        profilePhone ?? null,
        profileLocation ?? null,
        profileHeadline ?? null,
        profileExperience ?? null,
        JSON.stringify(profileSkills),
        candidateId,
      ],
    );
  } else {
    candidateId = `cand-${Crypto.randomUUID()}`;

    await db.runAsync(
      `INSERT INTO candidates (
        id, company_id, full_name, email, phone, location, headline,
        experience_years, skills, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        candidateId,
        vacancy.company_id,
        profileFullName,
        normalizedEmail,
        profilePhone ?? null,
        profileLocation ?? null,
        profileHeadline ?? null,
        profileExperience ?? null,
        JSON.stringify(profileSkills),
        now,
      ],
    );
  }

  const applicationId = `app-${Crypto.randomUUID()}`;
  const trackingToken = Crypto.randomUUID();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO applications (
        id, vacancy_id, candidate_id, stage_id, cover_note, source,
        tracking_token, form_version_id, submitted_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        applicationId,
        vacancy.id,
        candidateId,
        stage.id,
        input.coverNote ??
          findAnswer([/\b(cover note|why.*role|motivation|message)\b/i]) ??
          null,
        input.source ?? 'public_link',
        trackingToken,
        formVersion.id,
        now,
        now,
      ],
    );

    for (const answer of input.answers) {
      const field = fieldsById.get(answer.fieldId);

      if (!field) continue;

      await db.runAsync(
        `INSERT INTO application_answers (
          id, application_id, field_id, field_label, field_type, value,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          `answer-${Crypto.randomUUID()}`,
          applicationId,
          field.id,
          field.label,
          field.type,
          answer.value,
          now,
        ],
      );
    }

    for (const document of input.documents ?? []) {
      const fieldId =
        document.fieldId && fieldsById.has(document.fieldId)
          ? document.fieldId
          : null;

      await db.runAsync(
        `INSERT INTO application_documents (
          id, application_id, field_id, file_name, file_type, file_size,
          storage_path, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `doc-${Crypto.randomUUID()}`,
          applicationId,
          fieldId,
          document.fileName,
          document.fileType,
          document.fileSize,
          document.storagePath,
          now,
        ],
      );
    }

    await db.runAsync(
      `INSERT INTO application_activity (
        id, application_id, type, from_stage_id, to_stage_id, note,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        `app-activity-${Crypto.randomUUID()}`,
        applicationId,
        'submitted',
        null,
        stage.id,
        'Application submitted',
        now,
      ],
    );

    await db.runAsync(
      `INSERT INTO activity_logs (
        id, company_id, vacancy_id, application_id, actor_profile_id,
        type, description, metadata, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `log-${applicationId}-received`,
        vacancy.company_id,
        vacancy.id,
        applicationId,
        null,
        'application_received',
        `${input.candidate.fullName} applied for ${vacancy.title}`,
        null,
        now,
      ],
    );

    const recipients = await db.getAllAsync<{ profile_id: string }>(
      `SELECT profile_id FROM company_members WHERE company_id = ?`,
      [vacancy.company_id],
    );

    for (const recipient of recipients) {
      await insertNotification(db, {
        companyId: vacancy.company_id,
        recipientProfileId: recipient.profile_id,
        type: 'new_application',
        title: 'New application received',
        message: `${profileFullName.trim() || 'A candidate'} applied for ${vacancy.title}.`,
        relatedVacancyId: vacancy.id,
        relatedApplicationId: applicationId,
        eventKey: `application-submitted:${applicationId}`,
        createdAt: now,
      });
    }
  });

  return { applicationId, trackingToken };
}

export async function reorderVacancyPipelineStages(
  vacancyId: string,
  orderedStageIds: string[],
): Promise<void> {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    const current = await db.getAllAsync<{ id: string }>(
      `SELECT id
       FROM vacancy_pipeline_stages
       WHERE vacancy_id = ?
         AND is_archived = 0`,
      [vacancyId],
    );

    // The submitted order must contain exactly this vacancy's active stages:
    // no duplicates, nothing missing, nothing extra.
    const currentIds = new Set(current.map((row) => row.id));
    const requestedIds = new Set(orderedStageIds);

    if (
      requestedIds.size !== orderedStageIds.length ||
      requestedIds.size !== currentIds.size ||
      orderedStageIds.some((id) => !currentIds.has(id))
    ) {
      throw new Error(
        'The stage list is out of date. Close and reopen this screen, then try again.',
      );
    }

    for (const [index, id] of orderedStageIds.entries()) {
      await db.runAsync(
        `UPDATE vacancy_pipeline_stages
         SET sort_order = ?
         WHERE id = ? AND vacancy_id = ? AND is_archived = 0`,
        [index, id, vacancyId],
      );
    }
  });
}
