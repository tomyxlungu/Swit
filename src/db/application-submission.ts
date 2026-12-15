import type { FormDefinition, FormFieldType } from '@/constants/recruitment';

export type ApplicationSubmissionDocument = {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  /**
   * The location the candidate's upload was stored at. Usually a `file://`,
   * `content://` or `https://` URI, but older records may hold a path relative
   * to the app document directory.
   */
  storagePath: string;
};

export type ApplicationSubmissionField = {
  id: string;
  label: string;
  description?: string;
  type: FormFieldType;
  required: boolean;
  /** Raw value exactly as it was stored, or null when unanswered. */
  answer: string | null;
  documents: ApplicationSubmissionDocument[];
};

export type ApplicationSubmissionSection = {
  id: string;
  title: string;
  description?: string;
  fields: ApplicationSubmissionField[];
};

export type ApplicationSubmission = {
  applicationId: string;
  formVersionId: string | null;
  formVersionNumber: number | null;
  submittedAt: string;
  coverNote: string | null;
  sections: ApplicationSubmissionSection[];
  answeredCount: number;
  requiredTotal: number;
  requiredMissingCount: number;
};

export type StoredAnswer = {
  id: string;
  fieldId: string | null;
  fieldLabel: string;
  fieldType: string;
  value: string | null;
};

export type StoredDocument = {
  id: string;
  fieldId: string | null;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
};

type BuildApplicationSubmissionInput = {
  applicationId: string;
  formVersionId: string | null;
  formVersionNumber: number | null;
  submittedAt: string;
  coverNote: string | null;
  definition: FormDefinition | null;
  answers: StoredAnswer[];
  documents: StoredDocument[];
};

/**
 * Turns a stored form snapshot plus the candidate's rows into the exact
 * application a recruiter should see. Kept free of SQLite so it can be tested
 * and reused by exports without opening the database.
 *
 * Answers and documents that no longer belong to a known field are still
 * returned, so nothing the candidate provided is silently dropped.
 */
export function buildApplicationSubmission({
  applicationId,
  formVersionId,
  formVersionNumber,
  submittedAt,
  coverNote,
  definition,
  answers,
  documents,
}: BuildApplicationSubmissionInput): ApplicationSubmission {
  const definitionFieldIds = new Set<string>();
  const answersByField = new Map<string, string>();
  const documentsByField = new Map<string, ApplicationSubmissionDocument[]>();

  for (const section of definition?.sections ?? []) {
    for (const field of section.fields) {
      definitionFieldIds.add(field.id);
    }
  }

  for (const answer of answers) {
    if (!answer.fieldId) continue;

    // Duplicate rows should never happen, but concatenating keeps every value.
    const previous = answersByField.get(answer.fieldId);
    const value = answer.value ?? '';
    answersByField.set(
      answer.fieldId,
      previous === undefined ? value : `${previous}\n${value}`,
    );
  }

  for (const document of documents) {
    if (!document.fieldId) continue;

    const current = documentsByField.get(document.fieldId) ?? [];
    current.push({
      id: document.id,
      fileName: document.fileName,
      fileType: document.fileType,
      fileSize: document.fileSize,
      storagePath: document.storagePath,
    });
    documentsByField.set(document.fieldId, current);
  }

  const sections: ApplicationSubmissionSection[] = [];
  let answeredCount = 0;
  let requiredTotal = 0;
  let requiredMissingCount = 0;

  if (definition) {
    const orderedSections = [...definition.sections].sort(
      (first, second) => first.sortOrder - second.sortOrder,
    );

    for (const section of orderedSections) {
      const orderedFields = [...section.fields].sort(
        (first, second) => first.sortOrder - second.sortOrder,
      );

      const fields = orderedFields.map<ApplicationSubmissionField>((field) => {
        const rawAnswer = answersByField.get(field.id);
        const answer =
          rawAnswer && rawAnswer.trim().length > 0 ? rawAnswer : null;
        const fieldDocuments = documentsByField.get(field.id) ?? [];
        const isAnswered =
          field.type === 'file_upload'
            ? fieldDocuments.length > 0
            : answer !== null;

        if (field.required) {
          requiredTotal += 1;

          if (!isAnswered) requiredMissingCount += 1;
        }

        if (isAnswered) answeredCount += 1;

        return {
          id: field.id,
          label: field.label,
          description: field.description,
          type: field.type,
          required: field.required,
          answer,
          documents: fieldDocuments,
        };
      });

      sections.push({
        id: section.id,
        title: section.title,
        description: section.description,
        fields,
      });
    }
  }

  // Custom or removed questions survive in the answer snapshot. Show them
  // instead of hiding them because they are no longer in the form definition.
  const extraFields: ApplicationSubmissionField[] = answers
    .filter((answer) => !answer.fieldId || !definitionFieldIds.has(answer.fieldId))
    .map((answer) => {
      const value =
        answer.value && answer.value.trim().length > 0 ? answer.value : null;

      if (value) answeredCount += 1;

      return {
        id: `answer-${answer.id}`,
        label: answer.fieldLabel,
        type: answer.fieldType as FormFieldType,
        required: false,
        answer: value,
        documents: [],
      };
    });

  const extraDocuments = documents
    .filter(
      (document) => !document.fieldId || !definitionFieldIds.has(document.fieldId),
    )
    .map<ApplicationSubmissionDocument>((document) => ({
      id: document.id,
      fileName: document.fileName,
      fileType: document.fileType,
      fileSize: document.fileSize,
      storagePath: document.storagePath,
    }));

  if (extraDocuments.length > 0) {
    answeredCount += 1;
    extraFields.push({
      id: 'additional-documents',
      label: 'Other uploaded documents',
      type: 'file_upload',
      required: false,
      answer: null,
      documents: extraDocuments,
    });
  }

  if (extraFields.length > 0) {
    sections.push({
      id: 'additional-answers',
      title: definition ? 'Additional answers' : 'Submitted answers',
      description: definition
        ? 'Answers that are not part of the current form snapshot.'
        : undefined,
      fields: extraFields,
    });
  }

  return {
    applicationId,
    formVersionId,
    formVersionNumber,
    submittedAt,
    coverNote,
    sections,
    answeredCount,
    requiredTotal,
    requiredMissingCount,
  };
}
