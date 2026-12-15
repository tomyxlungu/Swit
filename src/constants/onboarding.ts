export type OnboardingSlide = {
  id: 'discover' | 'organise' | 'human';
  eyebrow: string;
  title: string;
  emphasis: string;
  lead: string;
  description: string;
  accent: 'electric' | 'violet' | 'carbon';
};

export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    id: 'discover',
    eyebrow: 'Share opportunities',
    title: 'Create a role,',
    emphasis: 'share one link',
    lead: 'Your next hire starts here.',
    description:
      'Create a job opening and share one simple application link. Give candidates an easy way to apply, wherever they find you.',
    accent: 'electric',
  },
  {
    id: 'organise',
    eyebrow: 'Stay organised',
    title: 'Every application,',
    emphasis: 'in one place',
    lead: 'Everything, right where you need it.',
    description:
      'Review applicant details, CVs, and responses in one organised workspace. No more searching through chats, inboxes, or scattered files.',
    accent: 'violet',
  },
  {
    id: 'human',
    eyebrow: 'Hire with confidence',
    title: 'Less time managing,',
    emphasis: 'more time choosing',
    lead: 'Keep the focus on people.',
    description:
      'Track each applicant’s progress, stay on top of every vacancy, and move through your hiring process with clarity and confidence.',
    accent: 'carbon',
  },
];
