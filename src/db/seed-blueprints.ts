import type {
    FormDefinition,
    FormFieldType,
    FormSectionDefinition,
    JobCategory,
    JobRole,
    PipelineStageKind,
} from '@/constants/recruitment';

export type SeedCategory = JobCategory & {
  roles: JobRole[];
};

export type FieldBlueprint = {
  key: string;
  label: string;
  description?: string;
  type: FormFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  acceptedTypes?: string[];
  maxFiles?: number;
  maxFileSizeMb?: number;
};

export type SectionBlueprint = {
  key: string;
  title: string;
  description?: string;
  fields: FieldBlueprint[];
};

export const SEED_CATEGORIES: SeedCategory[] = [
  {
    id: 'cat-beauty',
    name: 'Beauty & Personal Care',
    slug: 'beauty-personal-care',
    sortOrder: 0,
    roles: [
      {
        id: 'role-barber',
        categoryId: 'cat-beauty',
        name: 'Barber',
        slug: 'barber',
        sortOrder: 0,
      },
      {
        id: 'role-hair-stylist',
        categoryId: 'cat-beauty',
        name: 'Hair Stylist',
        slug: 'hair-stylist',
        sortOrder: 1,
      },
    ],
  },
  {
    id: 'cat-finance',
    name: 'Finance',
    slug: 'finance',
    sortOrder: 1,
    roles: [
      {
        id: 'role-accountant',
        categoryId: 'cat-finance',
        name: 'Accountant',
        slug: 'accountant',
        sortOrder: 0,
      },
    ],
  },
  {
    id: 'cat-creative',
    name: 'Creative & Design',
    slug: 'creative-design',
    sortOrder: 2,
    roles: [
      {
        id: 'role-product-designer',
        categoryId: 'cat-creative',
        name: 'Product Designer',
        slug: 'product-designer',
        sortOrder: 0,
      },
      {
        id: 'role-graphic-designer',
        categoryId: 'cat-creative',
        name: 'Graphic Designer',
        slug: 'graphic-designer',
        sortOrder: 1,
      },
      {
        id: 'role-brand-strategist',
        categoryId: 'cat-creative',
        name: 'Brand Strategist',
        slug: 'brand-strategist',
        sortOrder: 2,
      },
      {
        id: 'role-video-editor',
        categoryId: 'cat-creative',
        name: 'Video Editor',
        slug: 'video-editor',
        sortOrder: 3,
      },
    ],
  },
  {
    id: 'cat-sales',
    name: 'Sales & Retail',
    slug: 'sales-retail',
    sortOrder: 3,
    roles: [
      {
        id: 'role-sales-assistant',
        categoryId: 'cat-sales',
        name: 'Sales Assistant',
        slug: 'sales-assistant',
        sortOrder: 0,
      },
      {
        id: 'role-customer-success',
        categoryId: 'cat-sales',
        name: 'Customer Success Manager',
        slug: 'customer-success-manager',
        sortOrder: 1,
      },
    ],
  },
  {
    id: 'cat-tech',
    name: 'Technology',
    slug: 'technology',
    sortOrder: 4,
    roles: [
      {
        id: 'role-frontend',
        categoryId: 'cat-tech',
        name: 'Frontend Developer',
        slug: 'frontend-developer',
        sortOrder: 0,
      },
      {
        id: 'role-software',
        categoryId: 'cat-tech',
        name: 'Software Developer',
        slug: 'software-developer',
        sortOrder: 1,
      },
      {
        id: 'role-product-manager',
        categoryId: 'cat-tech',
        name: 'Product Manager',
        slug: 'product-manager',
        sortOrder: 2,
      },
      {
        id: 'role-backend',
        categoryId: 'cat-tech',
        name: 'Backend Developer',
        slug: 'backend-developer',
        sortOrder: 3,
      },
    ],
  },
  {
    id: 'cat-operations',
    name: 'Operations',
    slug: 'operations',
    sortOrder: 5,
    roles: [
      {
        id: 'role-operations-manager',
        categoryId: 'cat-operations',
        name: 'Operations Manager',
        slug: 'operations-manager',
        sortOrder: 0,
      },
    ],
  },
];

export const SEED_PIPELINE_STAGES: {
  key: string;
  name: string;
  kind: PipelineStageKind;
}[] = [
  { key: 'new', name: 'New', kind: 'active' },
  { key: 'review', name: 'Under review', kind: 'active' },
  { key: 'shortlist', name: 'Shortlisted', kind: 'active' },
  { key: 'assessment', name: 'Assessment', kind: 'active' },
  { key: 'interview', name: 'Interview', kind: 'active' },
  { key: 'offer', name: 'Offer', kind: 'active' },
  { key: 'hired', name: 'Hired', kind: 'hired' },
  { key: 'rejected', name: 'Rejected', kind: 'rejected' },
  { key: 'withdrawn', name: 'Withdrawn', kind: 'withdrawn' },
];

function baseSections(): SectionBlueprint[] {
  return [
    {
      key: 'personal',
      title: 'Personal information',
      fields: [
        {
          key: 'full-name',
          label: 'Full name',
          type: 'short_text',
          required: true,
          placeholder: 'Your full name',
        },
        {
          key: 'phone',
          label: 'Phone number',
          type: 'phone',
          required: true,
          placeholder: '+260 ...',
        },
        {
          key: 'email',
          label: 'Email address',
          type: 'email',
          required: true,
          placeholder: 'you@example.com',
        },
        {
          key: 'location',
          label: 'Location',
          type: 'short_text',
          placeholder: 'City, country',
        },
      ],
    },
    {
      key: 'experience',
      title: 'Professional experience',
      fields: [
        {
          key: 'headline',
          label: 'Current headline',
          type: 'short_text',
          placeholder: 'e.g. Product designer with 6 years in fintech',
        },
        {
          key: 'experience',
          label: 'Years of experience',
          type: 'number',
        },
        {
          key: 'previous-workplace',
          label: 'Previous workplace',
          type: 'short_text',
        },
        {
          key: 'skills',
          label: 'Professional skills and specialities',
          type: 'long_text',
          description: 'List the skills you would bring to this role.',
        },
        {
          key: 'qualifications',
          label: 'Relevant qualifications',
          type: 'long_text',
        },
      ],
    },
  ];
}

function supportingSection(): SectionBlueprint {
  return {
    key: 'supporting',
    title: 'Supporting documents',
    description:
      'Upload only what is relevant. You can add more later if the employer asks.',
    fields: [
      {
        key: 'cv',
        label: 'CV',
        type: 'file_upload',
        description: 'PDF or Word document.',
        acceptedTypes: [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
        maxFiles: 1,
        maxFileSizeMb: 10,
      },
      {
        key: 'certificates',
        label: 'Professional certificates',
        type: 'file_upload',
        description: 'Upload up to three certificates.',
        acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
        maxFiles: 3,
        maxFileSizeMb: 10,
      },
      {
        key: 'other-documents',
        label: 'Other relevant documents',
        type: 'file_upload',
        description: 'Anything else that supports your application.',
        acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
        maxFiles: 3,
        maxFileSizeMb: 10,
      },
    ],
  };
}

const ROLE_SECTIONS: Record<string, SectionBlueprint[]> = {
  'role-barber': [
    {
      key: 'portfolio',
      title: 'Portfolio',
      description:
        'Show us the work you are proud of. Upload each example separately.',
      fields: [
        {
          key: 'haircut-example',
          label: 'Haircut example',
          type: 'file_upload',
          required: true,
          description: 'Upload up to five recent haircut photographs.',
          acceptedTypes: ['image/jpeg', 'image/png'],
          maxFiles: 5,
          maxFileSizeMb: 10,
        },
        {
          key: 'beard-example',
          label: 'Beard styling example',
          type: 'file_upload',
          description: 'Upload up to three examples.',
          acceptedTypes: ['image/jpeg', 'image/png'],
          maxFiles: 3,
          maxFileSizeMb: 10,
        },
        {
          key: 'before-after',
          label: 'Before-and-after example',
          type: 'file_upload',
          description: 'Upload up to three pairs.',
          acceptedTypes: ['image/jpeg', 'image/png'],
          maxFiles: 3,
          maxFileSizeMb: 10,
        },
        {
          key: 'technique-video',
          label: 'Demonstration of technique',
          type: 'file_upload',
          description: 'Upload one short video (max 60 seconds).',
          acceptedTypes: ['video/mp4', 'video/quicktime'],
          maxFiles: 1,
          maxFileSizeMb: 50,
        },
      ],
    },
  ],
  'role-hair-stylist': [
    {
      key: 'portfolio',
      title: 'Portfolio',
      description: 'Show us a range of styling work.',
      fields: [
        {
          key: 'styling-example',
          label: 'Styling example',
          type: 'file_upload',
          required: true,
          description: 'Upload up to five photographs.',
          acceptedTypes: ['image/jpeg', 'image/png'],
          maxFiles: 5,
          maxFileSizeMb: 10,
        },
        {
          key: 'colour-example',
          label: 'Colour work',
          type: 'file_upload',
          description: 'Upload up to three examples.',
          acceptedTypes: ['image/jpeg', 'image/png'],
          maxFiles: 3,
          maxFileSizeMb: 10,
        },
        {
          key: 'technique-video',
          label: 'Demonstration of technique',
          type: 'file_upload',
          description: 'Upload one short video.',
          acceptedTypes: ['video/mp4', 'video/quicktime'],
          maxFiles: 1,
          maxFileSizeMb: 50,
        },
      ],
    },
  ],
  'role-product-designer': [
    {
      key: 'portfolio',
      title: 'Portfolio',
      description: 'Share the work that best shows how you think.',
      fields: [
        {
          key: 'case-study',
          label: 'Case study',
          type: 'file_upload',
          required: true,
          description: 'Upload up to three case studies (PDF or images).',
          acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
          maxFiles: 3,
          maxFileSizeMb: 20,
        },
        {
          key: 'portfolio-link',
          label: 'Portfolio link',
          type: 'short_text',
          description: 'A link to your online portfolio.',
        },
        {
          key: 'process-example',
          label: 'Process example',
          type: 'file_upload',
          description: 'Optional: show your process.',
          acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
          maxFiles: 2,
          maxFileSizeMb: 20,
        },
      ],
    },
  ],
  'role-graphic-designer': [
    {
      key: 'portfolio',
      title: 'Portfolio',
      description: 'Share a focused selection of your work.',
      fields: [
        {
          key: 'portfolio',
          label: 'Portfolio',
          type: 'file_upload',
          required: true,
          description: 'Upload up to five pieces (PDF or images).',
          acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
          maxFiles: 5,
          maxFileSizeMb: 20,
        },
        {
          key: 'portfolio-link',
          label: 'Portfolio link',
          type: 'short_text',
        },
      ],
    },
  ],
  'role-brand-strategist': [
    {
      key: 'portfolio',
      title: 'Writing and strategy samples',
      fields: [
        {
          key: 'writing-sample',
          label: 'Writing sample',
          type: 'file_upload',
          required: true,
          description: 'Upload up to two samples (PDF or Word).',
          acceptedTypes: [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          ],
          maxFiles: 2,
          maxFileSizeMb: 10,
        },
        {
          key: 'brand-case-study',
          label: 'Brand case study',
          type: 'file_upload',
          description: 'Optional: a case study you are proud of.',
          acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
          maxFiles: 2,
          maxFileSizeMb: 20,
        },
      ],
    },
  ],
  'role-video-editor': [
    {
      key: 'portfolio',
      title: 'Video portfolio',
      description: 'Share a focused selection of your strongest editing work.',
      fields: [
        {
          key: 'portfolio-link',
          label: 'Portfolio or showreel link',
          type: 'short_text',
          required: true,
          description: 'A YouTube, Vimeo, Drive or personal portfolio link.',
        },
        {
          key: 'editing-examples',
          label: 'Video editing examples',
          type: 'file_upload',
          required: true,
          description: 'Upload up to three videos that show your editing style.',
          acceptedTypes: ['video/mp4', 'video/quicktime'],
          maxFiles: 3,
          maxFileSizeMb: 100,
        },
        {
          key: 'before-after',
          label: 'Before-and-after footage',
          type: 'file_upload',
          description: 'Optional raw and edited footage or supporting images.',
          acceptedTypes: [
            'video/mp4',
            'video/quicktime',
            'image/jpeg',
            'image/png',
          ],
          maxFiles: 4,
          maxFileSizeMb: 100,
        },
      ],
    },
    {
      key: 'role-questions',
      title: 'Editing experience',
      fields: [
        {
          key: 'editing-software',
          label: 'Which editing tools do you use?',
          type: 'multi_choice',
          required: true,
          options: [
            'Adobe Premiere Pro',
            'Final Cut Pro',
            'DaVinci Resolve',
            'CapCut',
            'After Effects',
          ],
        },
        {
          key: 'remote-collaboration',
          label: 'Are you comfortable working with remote review cycles?',
          type: 'yes_no',
          required: true,
        },
      ],
    },
  ],
  'role-frontend': [
    {
      key: 'portfolio',
      title: 'Code and projects',
      fields: [
        {
          key: 'portfolio-link',
          label: 'GitHub or portfolio link',
          type: 'short_text',
          description: 'A link where we can see your work.',
        },
        {
          key: 'code-sample',
          label: 'Code sample',
          type: 'file_upload',
          description: 'Optional: a short code sample or repository export.',
          acceptedTypes: ['application/pdf', 'application/zip', 'text/plain'],
          maxFiles: 2,
          maxFileSizeMb: 20,
        },
        {
          key: 'project-description',
          label: 'Describe a project you are proud of',
          type: 'long_text',
          required: true,
        },
      ],
    },
  ],
  'role-software': [
    {
      key: 'portfolio',
      title: 'Code and projects',
      fields: [
        {
          key: 'portfolio-link',
          label: 'GitHub or portfolio link',
          type: 'short_text',
        },
        {
          key: 'code-sample',
          label: 'Code sample',
          type: 'file_upload',
          description: 'Optional: a short code sample or repository export.',
          acceptedTypes: ['application/pdf', 'application/zip', 'text/plain'],
          maxFiles: 2,
          maxFileSizeMb: 20,
        },
        {
          key: 'project-description',
          label: 'Describe a project you are proud of',
          type: 'long_text',
          required: true,
        },
      ],
    },
  ],
  'role-backend': [
    {
      key: 'portfolio',
      title: 'Code and projects',
      fields: [
        {
          key: 'portfolio-link',
          label: 'GitHub or portfolio link',
          type: 'short_text',
          required: true,
          description: 'A link where we can review your backend work.',
        },
        {
          key: 'project-description',
          label: 'Describe a backend system you built or improved',
          type: 'long_text',
          required: true,
          description: 'Tell us about its scale, reliability and your contribution.',
        },
        {
          key: 'code-sample',
          label: 'Code sample or technical case study',
          type: 'file_upload',
          description: 'Optional repository export or short technical write-up.',
          acceptedTypes: ['application/pdf', 'application/zip', 'text/plain'],
          maxFiles: 2,
          maxFileSizeMb: 20,
        },
      ],
    },
    {
      key: 'technical-experience',
      title: 'Technical experience',
      fields: [
        {
          key: 'backend-languages',
          label: 'Which backend languages and frameworks do you use?',
          type: 'multi_choice',
          required: true,
          options: ['Node.js', 'Python', 'PHP', 'Java', 'C#', 'Go', 'Ruby'],
        },
        {
          key: 'database-experience',
          label: 'Which databases have you worked with?',
          type: 'multi_choice',
          options: ['PostgreSQL', 'MySQL', 'SQLite', 'MongoDB', 'Redis'],
        },
        {
          key: 'production-apis',
          label: 'Have you built or maintained production APIs?',
          type: 'yes_no',
          required: true,
        },
      ],
    },
  ],
  'role-product-manager': [
    {
      key: 'portfolio',
      title: 'Product thinking',
      fields: [
        {
          key: 'product-decision',
          label: 'Tell us about a product decision you made',
          type: 'long_text',
          required: true,
        },
        {
          key: 'case-study',
          label: 'Product case study',
          type: 'file_upload',
          description: 'Optional: upload a case study.',
          acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
          maxFiles: 2,
          maxFileSizeMb: 20,
        },
      ],
    },
  ],
  'role-sales-assistant': [
    {
      key: 'role-questions',
      title: 'Role questions',
      fields: [
        {
          key: 'proud-sale',
          label: 'Tell us about a sale you are proud of',
          type: 'long_text',
          required: true,
        },
      ],
    },
  ],
  'role-customer-success': [
    {
      key: 'role-questions',
      title: 'Role questions',
      fields: [
        {
          key: 'client-story',
          label: 'Describe a client relationship you turned around',
          type: 'long_text',
          required: true,
        },
      ],
    },
  ],
  'role-accountant': [
    {
      key: 'role-questions',
      title: 'Role questions',
      fields: [
        {
          key: 'software',
          label: 'Accounting software you use',
          type: 'short_text',
        },
        {
          key: 'certification',
          label: 'Professional certification',
          type: 'file_upload',
          description: 'Upload a relevant certificate.',
          acceptedTypes: ['application/pdf', 'image/jpeg', 'image/png'],
          maxFiles: 2,
          maxFileSizeMb: 10,
        },
      ],
    },
  ],
  'role-operations-manager': [
    {
      key: 'role-questions',
      title: 'Role questions',
      fields: [
        {
          key: 'process-improvement',
          label: 'Describe a process you improved',
          type: 'long_text',
          required: true,
        },
      ],
    },
  ],
};

export function buildFormBlueprint(roleId: string): SectionBlueprint[] {
  return [
    ...baseSections(),
    ...(ROLE_SECTIONS[roleId] ?? []),
    supportingSection(),
  ];
}

export function buildFormDefinition(
  roleId: string,
  templateId: string,
): FormDefinition {
  const sections: FormSectionDefinition[] = buildFormBlueprint(roleId).map(
    (section, sectionIndex) => ({
      id: `sec-${roleId}-${section.key}`,
      title: section.title,
      description: section.description,
      sortOrder: sectionIndex,
      fields: section.fields.map((field, fieldIndex) => ({
        id: `field-${roleId}-${field.key}`,
        label: field.label,
        description: field.description,
        type: field.type,
        required: Boolean(field.required),
        options: field.options,
        placeholder: field.placeholder,
        acceptedTypes: field.acceptedTypes,
        maxFiles: field.maxFiles,
        maxFileSizeMb: field.maxFileSizeMb,
        sortOrder: fieldIndex,
      })),
    }),
  );

  return {
    templateId,
    version: 1,
    sections,
  };
}
