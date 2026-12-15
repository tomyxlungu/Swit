import {
    applicantStageForPipelineStage,
    type PipelineStageKind,
} from '@/constants/recruitment';
import type {
    Applicant,
    ApplicantStage,
    CompanyProfile,
    EmploymentType,
    Vacancy,
    VacancyStatus,
} from '@/constants/workspace';

export type CompanyRow = {
  id: string;
  name: string;
  industry: string | null;
  location: string | null;
  website: string | null;
  hiring_link: string | null;
  about: string | null;
  vision: string | null;
  logo_url: string | null;
  created_at: string;
};

export type VacancyRow = {
  id: string;
  company_id: string;
  category_id: string | null;
  role_id: string | null;
  title: string;
  department: string | null;
  location: string | null;
  employment_type: EmploymentType;
  status: VacancyStatus;
  description: string;
  salary: string | null;
  slug: string;
  form_version_id: string | null;
  closes_at: string | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  role_name?: string | null;
  category_name?: string | null;
};

export type ApplicantRow = {
  id: string;
  vacancy_id: string;
  candidate_id: string;
  stage_id: string;
  full_name: string;
  email: string;
  location: string | null;
  headline: string | null;
  experience_years: number | null;
  skills: string | null;
  cover_note: string | null;
  submitted_at: string;
  stage_name: string;
  stage_kind: PipelineStageKind;
};

export type SubscriptionRow = {
  id: string;
  company_id: string;
  plan_id: string;
  status: string;
  started_at: string;
  expires_at: string | null;
  created_at: string;
};

export type JobCategoryRow = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
};

export type JobRoleRow = {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  sort_order: number;
};

export type FormTemplateRow = {
  id: string;
  role_id: string | null;
  name: string;
  description: string | null;
  is_system: number;
  created_at: string;
};

export type FormSectionRow = {
  id: string;
  template_id: string;
  title: string;
  description: string | null;
  sort_order: number;
};

export type FormFieldRow = {
  id: string;
  section_id: string;
  label: string;
  description: string | null;
  field_type: string;
  is_required: number;
  options: string | null;
  placeholder: string | null;
  accepted_types: string | null;
  max_files: number | null;
  max_file_size_mb: number | null;
  sort_order: number;
  created_at: string;
};

export type PipelineTemplateRow = {
  id: string;
  company_id: string | null;
  name: string;
  is_system: number;
  created_at: string;
};

export type PipelineStageRow = {
  id: string;
  template_id: string;
  name: string;
  kind: PipelineStageKind;
  sort_order: number;
};

export type VacancyPipelineStageRow = {
  id: string;
  vacancy_id: string;
  name: string;
  kind: PipelineStageKind;
  sort_order: number;
};

export type VacancyFormVersionRow = {
  id: string;
  vacancy_id: string;
  template_id: string | null;
  version_number: number;
  definition: string;
  created_at: string;
  published_at: string | null;
};

export function parseJsonStringArray(value: string | null): string[] {
  if (!value) return [];

  try {
    const parsed: unknown = JSON.parse(value);

    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function mapCompany(row: CompanyRow): CompanyProfile {
  return {
    name: row.name,
    industry: row.industry ?? '',
    location: row.location ?? '',
    website: row.website ?? '',
    hiringLink: row.hiring_link ?? '',
    about: row.about ?? '',
    vision: row.vision ?? '',
  };
}

export function mapVacancy(row: VacancyRow): Vacancy {
  return {
    id: row.id,
    title: row.title,
    department: row.department ?? row.role_name ?? 'General',
    location: row.location ?? '',
    type: row.employment_type,
    status: row.status,
    description: row.description,
    salary: row.salary ?? undefined,
    createdAt: row.created_at,
    companyId: row.company_id,
    categoryId: row.category_id ?? undefined,
    roleId: row.role_id ?? undefined,
    slug: row.slug,
    formVersionId: row.form_version_id ?? undefined,
    closesAt: row.closes_at ?? undefined,
  };
}

export function mapApplicantStage(
  stageName: string,
  kind: PipelineStageKind,
): ApplicantStage {
  return applicantStageForPipelineStage(stageName, kind);
}

export function mapApplicant(row: ApplicantRow): Applicant {
  return {
    id: row.id,
    name: row.full_name,
    email: row.email,
    headline: row.headline ?? '',
    location: row.location ?? '',
    experienceYears: row.experience_years ?? 0,
    vacancyId: row.vacancy_id,
    stage: mapApplicantStage(row.stage_name, row.stage_kind),
    appliedAt: row.submitted_at,
    skills: parseJsonStringArray(row.skills),
    note: row.cover_note ?? '',
    applicationId: row.id,
    candidateId: row.candidate_id,
    stageId: row.stage_id,
    pipelineStageId: row.stage_id,
    pipelineStageName: row.stage_name,
  };
}
