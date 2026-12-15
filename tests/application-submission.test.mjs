import assert from 'node:assert/strict';
import test from 'node:test';

import { buildApplicationSubmission } from '../src/db/application-submission.ts';
import {
    SEED_CATEGORIES,
    buildFormDefinition,
} from '../src/db/seed-blueprints.ts';

const BASE_INPUT = {
  applicationId: 'app-1',
  formVersionId: 'form-v1',
  formVersionNumber: 1,
  submittedAt: '2026-01-15T10:00:00.000Z',
  coverNote: null,
  answers: [],
  documents: [],
};

function field(id, type, sortOrder, overrides = {}) {
  return {
    id,
    label: overrides.label ?? id,
    type,
    required: false,
    sortOrder,
    ...overrides,
  };
}

function definition(fields, version = 1) {
  return {
    templateId: 'template-1',
    version,
    sections: [
      {
        id: 'section-1',
        title: 'Application',
        sortOrder: 0,
        fields,
      },
    ],
  };
}

function answer(id, fieldId, value, label = fieldId, type = 'short_text') {
  return { id, fieldId, fieldLabel: label, fieldType: type, value };
}

function document(id, fieldId, fileName = `${id}.jpg`) {
  return {
    id,
    fieldId,
    fileName,
    fileType: fileName.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg',
    fileSize: 1024,
    storagePath: `https://media.test/${fileName}`,
  };
}

test('renders every supported field type in snapshot order with its stored answer', () => {
  const fields = [
    field('file', 'file_upload', 9, { required: true }),
    field('yes-no', 'yes_no', 8),
    field('multi', 'multi_choice', 7),
    field('single', 'single_choice', 6),
    field('date', 'date', 5),
    field('number', 'number', 4),
    field('phone', 'phone', 3),
    field('email', 'email', 2),
    field('long', 'long_text', 1),
    field('short', 'short_text', 0, { required: true }),
  ];
  const answers = [
    answer('a-short', 'short', 'Amara'),
    answer('a-long', 'long', 'A detailed answer', 'long', 'long_text'),
    answer('a-email', 'email', 'amara@example.com', 'email', 'email'),
    answer('a-phone', 'phone', '+260 970 000 000', 'phone', 'phone'),
    answer('a-number', 'number', '4', 'number', 'number'),
    answer('a-date', 'date', '2026-02-01', 'date', 'date'),
    answer('a-single', 'single', 'Hybrid', 'single', 'single_choice'),
    answer(
      'a-multi',
      'multi',
      '["Portfolio","Full-time"]',
      'multi',
      'multi_choice',
    ),
    answer('a-yes-no', 'yes-no', 'true', 'yes-no', 'yes_no'),
  ];

  const submission = buildApplicationSubmission({
    ...BASE_INPUT,
    definition: definition(fields),
    answers,
    documents: [document('work-1', 'file'), document('work-2', 'file')],
  });

  assert.deepEqual(
    submission.sections[0].fields.map((item) => item.id),
    [
      'short',
      'long',
      'email',
      'phone',
      'number',
      'date',
      'single',
      'multi',
      'yes-no',
      'file',
    ],
  );
  assert.equal(submission.answeredCount, 10);
  assert.equal(submission.requiredTotal, 2);
  assert.equal(submission.requiredMissingCount, 0);
  assert.equal(
    submission.sections[0].fields[7].answer,
    '["Portfolio","Full-time"]',
    'The stored submission value must not be rewritten for presentation.',
  );
  assert.deepEqual(
    submission.sections[0].fields[9].documents.map((item) => item.id),
    ['work-1', 'work-2'],
  );
});

test('distinguishes optional unanswered fields from required missing fields', () => {
  const submission = buildApplicationSubmission({
    ...BASE_INPUT,
    definition: definition([
      field('optional', 'long_text', 0),
      field('required', 'short_text', 1, { required: true }),
      field('required-file', 'file_upload', 2, { required: true }),
    ]),
  });

  assert.equal(submission.answeredCount, 0);
  assert.equal(submission.requiredTotal, 2);
  assert.equal(submission.requiredMissingCount, 2);
  assert.deepEqual(
    submission.sections[0].fields.map((item) => item.answer),
    [null, null, null],
  );
});

test('keeps mixed and multiple attachments scoped to their original question', () => {
  const submission = buildApplicationSubmission({
    ...BASE_INPUT,
    definition: definition([
      field('work', 'file_upload', 0),
      field('certificates', 'file_upload', 1),
    ]),
    documents: [
      document('work-image', 'work', 'example.jpg'),
      document('work-video', 'work', 'example.mp4'),
      document('certificate', 'certificates', 'certificate.jpg'),
    ],
  });

  const [work, certificates] = submission.sections[0].fields;
  assert.deepEqual(
    work.documents.map((item) => item.id),
    ['work-image', 'work-video'],
  );
  assert.deepEqual(
    certificates.documents.map((item) => item.id),
    ['certificate'],
  );
});

test('preserves orphan answers and documents when no historical form exists', () => {
  const submission = buildApplicationSubmission({
    ...BASE_INPUT,
    formVersionId: null,
    formVersionNumber: null,
    definition: null,
    answers: [
      answer('legacy-answer', 'removed-field', 'Still visible', 'Original label'),
      answer('empty-answer', 'optional-field', '', 'Optional label'),
    ],
    documents: [document('legacy-file', 'removed-upload')],
  });

  assert.equal(submission.formVersionId, null);
  assert.equal(submission.sections[0].title, 'Submitted answers');
  assert.equal(submission.sections[0].fields[0].label, 'Original label');
  assert.equal(submission.sections[0].fields[0].answer, 'Still visible');
  assert.equal(submission.sections[0].fields[2].label, 'Other uploaded documents');
  assert.equal(submission.answeredCount, 2);
});

test('a later form definition does not alter a previously built submission', () => {
  const originalDefinition = definition([
    field('original', 'short_text', 0, {
      label: 'Original question',
      required: true,
    }),
  ]);
  const originalSubmission = buildApplicationSubmission({
    ...BASE_INPUT,
    definition: originalDefinition,
    answers: [answer('answer-1', 'original', 'Historical answer')],
  });

  const editedDefinition = definition(
    [
      field('replacement', 'yes_no', 0, {
        label: 'Replacement question',
      }),
    ],
    2,
  );
  const currentForm = buildApplicationSubmission({
    ...BASE_INPUT,
    formVersionId: 'form-v2',
    formVersionNumber: 2,
    definition: editedDefinition,
    answers: [],
  });

  assert.equal(originalSubmission.formVersionId, 'form-v1');
  assert.equal(
    originalSubmission.sections[0].fields[0].label,
    'Original question',
  );
  assert.equal(originalSubmission.sections[0].fields[0].required, true);
  assert.equal(
    originalSubmission.sections[0].fields[0].answer,
    'Historical answer',
  );
  assert.equal(currentForm.sections[0].fields[0].label, 'Replacement question');
});

test('ships complete Video Editor and Backend Developer application templates', () => {
  const roles = SEED_CATEGORIES.flatMap((category) => category.roles);
  assert.equal(new Set(roles.map((role) => role.id)).size, roles.length);

  const expectations = [
    {
      roleId: 'role-video-editor',
      name: 'Video Editor',
      label: 'Video editing examples',
      type: 'file_upload',
    },
    {
      roleId: 'role-backend',
      name: 'Backend Developer',
      label: 'Which backend languages and frameworks do you use?',
      type: 'multi_choice',
    },
  ];

  for (const expectation of expectations) {
    assert.ok(roles.some((role) => role.id === expectation.roleId));
    assert.ok(roles.some((role) => role.name === expectation.name));

    const form = buildFormDefinition(
      expectation.roleId,
      `tpl-${expectation.roleId}`,
    );
    const fields = form.sections.flatMap((section) => section.fields);
    const roleField = fields.find((item) => item.label === expectation.label);

    assert.ok(roleField, `${expectation.name} role-specific question is missing`);
    assert.equal(roleField.type, expectation.type);
    assert.ok(fields.some((item) => item.type === 'yes_no'));
    assert.ok(fields.some((item) => item.label === 'Full name'));
    assert.ok(fields.some((item) => item.label === 'CV'));
  }
});
