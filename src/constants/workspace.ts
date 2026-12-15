export type VacancyStatus = 'draft' | 'open' | 'paused' | 'closed';

export type EmploymentType =
  | 'Full-time'
  | 'Part-time'
  | 'Contract'
  | 'Internship';

export type ApplicantStage = 'new' | 'reviewing' | 'shortlisted' | 'rejected';

export type Vacancy = {
  id: string;
  title: string;
  department: string;
  location: string;
  type: EmploymentType;
  status: VacancyStatus;
  description: string;
  salary?: string;
  createdAt: string;
  companyId?: string;
  categoryId?: string;
  roleId?: string;
  slug?: string;
  formVersionId?: string;
  closesAt?: string;
};

export type VacancyDraft = Omit<Vacancy, 'id' | 'status' | 'createdAt'>;

export type Applicant = {
  id: string;
  name: string;
  email: string;
  headline: string;
  location: string;
  experienceYears: number;
  vacancyId: string;
  stage: ApplicantStage;
  appliedAt: string;
  skills: string[];
  note: string;
  applicationId?: string;
  candidateId?: string;
  stageId?: string;
  pipelineStageId?: string;
  pipelineStageName?: string;
};

export type CompanyProfile = {
  name: string;
  industry: string;
  location: string;
  website: string;
  hiringLink: string;
  about: string;
  vision: string;
};

export type PlanId =
  | 'free'
  | 'solo'
  | 'team'
  | 'business'
  | 'one-vacancy-pass'
  | 'starter'
  | 'standard'
  | 'extended'
  | 'basic'
  | 'plus'
  | 'pro';

export type PlanBilling = 'campaign' | 'monthly';

export type Plan = {
  id: PlanId;
  name: string;
  tagline: string;
  price: number;
  period: string;
  billing: PlanBilling;
  activeVacancyLimit: number;
  draftLimit?: number;
  teamSeats: number;
  durationDays?: number;
  launch: boolean;
  highlight?: boolean;
  features: string[];
};

export type ActivePlanState = {
  id: PlanId;
  startedAt: string;
  expiresAt?: string;
};

export type ComparisonPlanId =
  | 'one-vacancy-pass'
  | 'solo'
  | 'team'
  | 'business';

export type PlanComparisonRow = {
  label: string;
  values: Record<ComparisonPlanId, string | boolean>;
};

export const COMPARISON_PLAN_IDS: ComparisonPlanId[] = [
  'one-vacancy-pass',
  'solo',
  'team',
  'business',
];

export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'For businesses trying Swit',
    price: 0,
    period: 'free',
    billing: 'campaign',
    activeVacancyLimit: 1,
    draftLimit: 1,
    teamSeats: 1,
    launch: true,
    features: [
      '1 active vacancy',
      'Standard application form',
      'Basic applicant pipeline',
      '1 recruiter',
    ],
  },
  {
    id: 'one-vacancy-pass',
    name: 'One-vacancy pass',
    tagline: 'One hiring campaign for 30 days',
    price: 79,
    period: '30 days',
    billing: 'campaign',
    activeVacancyLimit: 1,
    teamSeats: 1,
    durationDays: 30,
    launch: true,
    features: [
      'One hiring campaign',
      'Valid for 30 days',
      'No monthly subscription',
    ],
  },
  {
    id: 'solo',
    name: 'Solo',
    tagline: 'For small businesses hiring regularly',
    price: 99,
    period: 'month',
    billing: 'monthly',
    activeVacancyLimit: 3,
    teamSeats: 2,
    durationDays: 30,
    launch: true,
    features: [
      '3 active vacancies',
      'Unlimited applicants',
      'Custom application questions',
      'CV and document collection',
      '2 recruiter seats',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    tagline: 'For growing businesses',
    price: 249,
    period: 'month',
    billing: 'monthly',
    activeVacancyLimit: 10,
    teamSeats: 5,
    durationDays: 30,
    launch: true,
    highlight: true,
    features: [
      '10 active vacancies',
      'Unlimited applicants',
      'Custom application forms',
      'Custom hiring pipelines',
      '5 team members',
      'Collaboration and applicant notes',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    tagline: 'For larger organisations',
    price: 499,
    period: 'month',
    billing: 'monthly',
    activeVacancyLimit: 25,
    teamSeats: 10,
    durationDays: 30,
    launch: true,
    features: [
      '25 active vacancies',
      '10 team members',
      'Advanced permissions',
      'Activity history and reporting',
      'Priority support',
    ],
  },
];

export const FREE_PLAN =
  PLANS.find((plan) => plan.id === 'free') ?? PLANS[0];

export const PLAN_COMPARISON: PlanComparisonRow[] = [
  {
    label: 'Active vacancies',
    values: {
      'one-vacancy-pass': '1',
      solo: '3',
      team: '10',
      business: '25',
    },
  },
  {
    label: 'Recruiter seats',
    values: {
      'one-vacancy-pass': '1',
      solo: '2',
      team: '5',
      business: '10',
    },
  },
  {
    label: 'Custom application forms',
    values: {
      'one-vacancy-pass': false,
      solo: 'Questions',
      team: true,
      business: true,
    },
  },
  {
    label: 'Custom hiring pipelines',
    values: {
      'one-vacancy-pass': false,
      solo: false,
      team: true,
      business: true,
    },
  },
  {
    label: 'CV and documents',
    values: {
      'one-vacancy-pass': true,
      solo: true,
      team: true,
      business: true,
    },
  },
  {
    label: 'Collaboration notes',
    values: {
      'one-vacancy-pass': false,
      solo: false,
      team: true,
      business: true,
    },
  },
  {
    label: 'Advanced permissions',
    values: {
      'one-vacancy-pass': false,
      solo: false,
      team: false,
      business: true,
    },
  },
  {
    label: 'Reporting',
    values: {
      'one-vacancy-pass': false,
      solo: false,
      team: 'Activity',
      business: 'Advanced',
    },
  },
  {
    label: 'Priority support',
    values: {
      'one-vacancy-pass': false,
      solo: false,
      team: false,
      business: true,
    },
  },
];

export function planById(id: PlanId): Plan {
  const aliases: Partial<Record<PlanId, PlanId>> = {
    starter: 'one-vacancy-pass',
    standard: 'one-vacancy-pass',
    extended: 'one-vacancy-pass',
    basic: 'solo',
    plus: 'team',
    pro: 'business',
  };

  const resolvedId = aliases[id] ?? id;
  return PLANS.find((plan) => plan.id === resolvedId) ?? FREE_PLAN;
}

export function createActivePlanState(plan: Plan): ActivePlanState {
  const startedAt = new Date();
  const expiresAt = plan.durationDays
    ? new Date(
        startedAt.getTime() + plan.durationDays * 24 * 60 * 60 * 1000,
      ).toISOString()
    : undefined;

  return {
    id: plan.id,
    startedAt: startedAt.toISOString(),
    expiresAt,
  };
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function vacancyLimitMessage(plan: Plan) {
  if (plan.activeVacancyLimit === 0) {
    return 'Free lets you draft and preview a vacancy but not publish it. Choose a campaign to make a role live.';
  }

  return `Your ${plan.name} plan includes ${plan.activeVacancyLimit} active ${
    plan.activeVacancyLimit === 1 ? 'vacancy' : 'vacancies'
  }. Close or pause one, or move to a bigger plan to add another.`;
}

export function formatPlanDate(iso?: string) {
  if (!iso) return 'No renewal';

  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}


export const COMPANY: CompanyProfile = {
  name: 'Northwind Studio',
  industry: 'Design & product studio',
  location: 'Berlin · Remote-first',
  website: 'northwind.studio',
  hiringLink: 'swit.app/northwind',
  about:
    'We design calm, useful products for ambitious teams across Europe — and we hire the same way we build: with care, clarity and a point of view.',
  vision:
    'Hiring should feel human. One role, one link, and every applicant in view — so a small team can make big decisions without losing the person behind the CV.',
};

export const VACANCY_STATUS_LABELS: Record<VacancyStatus, string> = {
  draft: 'Draft',
  open: 'Open',
  paused: 'Paused',
  closed: 'Closed',
};

export const STAGE_LABELS: Record<ApplicantStage, string> = {
  new: 'New',
  reviewing: 'In review',
  shortlisted: 'Shortlisted',
  rejected: 'Rejected',
};

export const EMPLOYMENT_TYPES: EmploymentType[] = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
];

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

export const SEED_VACANCIES: Vacancy[] = [
  {
    id: 'vac-designer',
    title: 'Senior Product Designer',
    department: 'Design',
    location: 'Remote (EU)',
    type: 'Full-time',
    status: 'open',
    salary: '€70k – €90k',
    description:
      'Own the end-to-end design of our client products. You will pair with engineers, run discovery, and turn messy problems into calm, usable interfaces.',
    createdAt: daysAgo(12),
  },
  {
    id: 'vac-frontend',
    title: 'Frontend Engineer',
    department: 'Engineering',
    location: 'Berlin · Hybrid',
    type: 'Full-time',
    status: 'open',
    salary: '€65k – €85k',
    description:
      'Build fast, accessible interfaces in React and TypeScript. You care about the last ten percent of polish and enjoy shipping close to the customer.',
    createdAt: daysAgo(5),
  },
  {
    id: 'vac-brand',
    title: 'Brand Strategist',
    department: 'Marketing',
    location: 'London · Hybrid',
    type: 'Contract',
    status: 'paused',
    salary: '£450 / day',
    description:
      'Shape positioning and voice for a portfolio of ambitious brands. Six-month contract with the option to extend.',
    createdAt: daysAgo(20),
  },
  {
    id: 'vac-success',
    title: 'Customer Success Lead',
    department: 'Operations',
    location: 'Remote (EU)',
    type: 'Full-time',
    status: 'open',
    salary: '€55k – €70k',
    description:
      'Be the voice of our clients inside the studio. You will onboard new partners, keep projects healthy, and turn feedback into better work.',
    createdAt: daysAgo(3),
  },
  {
    id: 'vac-intern',
    title: 'Product Intern',
    department: 'Product',
    location: 'Remote',
    type: 'Internship',
    status: 'closed',
    salary: '€1.8k / month',
    description:
      'A six-month internship for someone curious about research, product thinking and design. Applications for this cohort are closed.',
    createdAt: daysAgo(45),
  },
];

export const SEED_APPLICANTS: Applicant[] = [
  {
    id: 'app-amara',
    name: 'Amara Okafor',
    email: 'amara.okafor@example.com',
    headline: 'Product designer with 8 years in fintech and health',
    location: 'Lisbon, PT',
    experienceYears: 8,
    vacancyId: 'vac-designer',
    stage: 'new',
    appliedAt: daysAgo(0),
    skills: ['Product design', 'Figma', 'Research', 'Design systems'],
    note: 'I have spent the last four years turning dense financial tools into interfaces people actually enjoy using. I would love to bring that calm to your client work.',
  },
  {
    id: 'app-lucas',
    name: 'Lucas Meyer',
    email: 'lucas.meyer@example.com',
    headline: 'Frontend engineer focused on accessibility and motion',
    location: 'Berlin, DE',
    experienceYears: 6,
    vacancyId: 'vac-frontend',
    stage: 'new',
    appliedAt: daysAgo(1),
    skills: ['React', 'TypeScript', 'Accessibility', 'Animation'],
    note: 'Your studio’s work on the transit app is exactly the kind of detail I care about. I build component systems that stay fast as they grow.',
  },
  {
    id: 'app-priya',
    name: 'Priya Raman',
    email: 'priya.raman@example.com',
    headline: 'Design lead who loves zero-to-one products',
    location: 'Amsterdam, NL',
    experienceYears: 10,
    vacancyId: 'vac-designer',
    stage: 'reviewing',
    appliedAt: daysAgo(2),
    skills: ['Design leadership', 'Prototyping', 'Strategy'],
    note: 'I have led design for two early-stage products and still love being hands-on. I am looking for a studio where craft and client trust matter equally.',
  },
  {
    id: 'app-noah',
    name: 'Noah Bennett',
    email: 'noah.bennett@example.com',
    headline: 'React engineer with a soft spot for design systems',
    location: 'Manchester, UK',
    experienceYears: 5,
    vacancyId: 'vac-frontend',
    stage: 'shortlisted',
    appliedAt: daysAgo(3),
    skills: ['React', 'Design systems', 'Testing', 'Node.js'],
    note: 'I have shipped three design systems from scratch. I would love to do that again with a team that treats the library as a product.',
  },
  {
    id: 'app-sofia',
    name: 'Sofia Alvarez',
    email: 'sofia.alvarez@example.com',
    headline: 'Brand strategist for purpose-led companies',
    location: 'Madrid, ES',
    experienceYears: 7,
    vacancyId: 'vac-brand',
    stage: 'new',
    appliedAt: daysAgo(1),
    skills: ['Brand strategy', 'Positioning', 'Copywriting'],
    note: 'I help teams find the sentence they keep repeating because it is finally true. Your studio feels like a natural next chapter.',
  },
  {
    id: 'app-ethan',
    name: 'Ethan Cole',
    email: 'ethan.cole@example.com',
    headline: 'Senior product designer, ex-agency',
    location: 'Dublin, IE',
    experienceYears: 9,
    vacancyId: 'vac-designer',
    stage: 'shortlisted',
    appliedAt: daysAgo(4),
    skills: ['Interaction design', 'Prototyping', 'Workshops'],
    note: 'Agency work taught me to ask better questions before opening Figma. I am looking for a smaller team with higher standards.',
  },
  {
    id: 'app-mei',
    name: 'Mei Tanaka',
    email: 'mei.tanaka@example.com',
    headline: 'Frontend developer moving from Vue to React',
    location: 'Remote',
    experienceYears: 4,
    vacancyId: 'vac-frontend',
    stage: 'rejected',
    appliedAt: daysAgo(6),
    skills: ['Vue', 'JavaScript', 'CSS'],
    note: 'I am mid-way through a deliberate move to React and would be glad to grow into this role with the right team.',
  },
  {
    id: 'app-daniel',
    name: 'Daniel Kim',
    email: 'daniel.kim@example.com',
    headline: 'Customer success lead with a background in ops',
    location: 'Berlin, DE',
    experienceYears: 6,
    vacancyId: 'vac-success',
    stage: 'reviewing',
    appliedAt: daysAgo(2),
    skills: ['Client onboarding', 'Operations', 'Retention'],
    note: 'I like the unglamorous parts of client work: clear expectations, fast follow-ups, and honest updates. That is where trust is built.',
  },
  {
    id: 'app-fatima',
    name: 'Fatima Zahra',
    email: 'fatima.zahra@example.com',
    headline: 'Product designer with a research-first practice',
    location: 'Paris, FR',
    experienceYears: 5,
    vacancyId: 'vac-designer',
    stage: 'new',
    appliedAt: daysAgo(0),
    skills: ['Research', 'UX writing', 'Figma'],
    note: 'I started in journalism, so I still begin every design problem by listening. I would love to do that with your team.',
  },
  {
    id: 'app-oliver',
    name: 'Oliver Grant',
    email: 'oliver.grant@example.com',
    headline: 'Brand and content strategist for B2B teams',
    location: 'London, UK',
    experienceYears: 11,
    vacancyId: 'vac-brand',
    stage: 'reviewing',
    appliedAt: daysAgo(5),
    skills: ['Positioning', 'Content strategy', 'Research'],
    note: 'Most brand work fails because nobody decided what the company is for. I help teams decide, then write it down.',
  },
];

export function formatRelativeDate(iso: string) {
  const days = Math.floor(
    (Date.now() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000),
  );

  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
}

export function formatToday() {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
