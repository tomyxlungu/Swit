/**
 * Domain types for the vacancy-centred recruitment model.
 *
 * These types intentionally sit outside the current UI state so the
 * application-form, pipeline and application layers can grow without
 * reshaping the existing workspace screens.
 */

import type { ApplicantStage } from './workspace';

export type PipelineStageKind = 'active' | 'hired' | 'rejected' | 'withdrawn';

export type JobCategory = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
};

export type JobRole = {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  sortOrder: number;
};

export type FormFieldType =
  | 'short_text'
  | 'long_text'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'single_choice'
  | 'multi_choice'
  | 'yes_no'
  | 'file_upload';

export type FormFieldDefinition = {
  id: string;
  label: string;
  description?: string;
  type: FormFieldType;
  required: boolean;
  options?: string[];
  placeholder?: string;
  acceptedTypes?: string[];
  maxFiles?: number;
  maxFileSizeMb?: number;
  sortOrder: number;
};

export type FormSectionDefinition = {
  id: string;
  title: string;
  description?: string;
  sortOrder: number;
  fields: FormFieldDefinition[];
};

/**
 * An immutable snapshot of the form a vacancy was published with.
 * Editing a reusable template must never rewrite this definition.
 */
export type FormDefinition = {
  templateId: string;
  version: number;
  sections: FormSectionDefinition[];
};

export type PipelineStage = {
  id: string;
  name: string;
  kind: PipelineStageKind;
  sortOrder: number;
};

export function applicantStageForPipelineStage(
  stageName: string,
  kind: PipelineStageKind,
): ApplicantStage {
  if (kind === 'rejected' || kind === 'withdrawn') return 'rejected';
  if (kind === 'hired') return 'shortlisted';

  switch (stageName.trim().toLowerCase()) {
    case 'new':
      return 'new';
    case 'under review':
      return 'reviewing';
    case 'shortlisted':
      return 'shortlisted';
    default:
      return 'reviewing';
  }
}

export type PipelineTemplate = {
  id: string;
  companyId?: string;
  name: string;
  isSystem: boolean;
  stages: PipelineStage[];
};

export type Candidate = {
  id: string;
  companyId: string;
  fullName: string;
  email: string;
  phone?: string;
  location?: string;
  headline?: string;
  experienceYears?: number;
  skills: string[];
  createdAt: string;
};

export type Application = {
  id: string;
  vacancyId: string;
  candidateId: string;
  stageId: string;
  coverNote?: string;
  source?: string;
  trackingToken?: string;
  submittedAt: string;
  updatedAt: string;
};

export type CandidateProfileField =
  | 'full_name'
  | 'email'
  | 'phone'
  | 'location'
  | 'headline'
  | 'experience_years'
  | 'skills';

export type CandidateProfileMapping = {
  id: string;
  companyId: string;
  formFieldId: string;
  candidateField: CandidateProfileField;
  createdAt: string;
};

export type ApplicationAnswer = {
  id: string;
  applicationId: string;
  fieldId: string;
  value: string;
  createdAt: string;
};

export type ApplicationDocument = {
  id: string;
  applicationId: string;
  fieldId?: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
  createdAt: string;
};

export type ApplicationNote = {
  id: string;
  applicationId: string;
  authorProfileId?: string;
  body: string;
  createdAt: string;
};

export type ApplicationActivity = {
  id: string;
  applicationId: string;
  type: string;
  fromStageId?: string;
  toStageId?: string;
  note?: string;
  createdAt: string;
};

export type SubscriptionRecord = {
  id: string;
  companyId: string;
  planId: string;
  status: 'active' | 'expired' | 'cancelled';
  startedAt: string;
  expiresAt?: string;
  createdAt: string;
};

export type PaymentRecord = {
  id: string;
  companyId: string;
  subscriptionId?: string;
  amount: number;
  currency: string;
  provider?: string;
  providerReference?: string;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  paidAt?: string;
  createdAt: string;
};
