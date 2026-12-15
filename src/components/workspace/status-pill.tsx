import { Text, View } from 'react-native';

import {
    STAGE_LABELS,
    VACANCY_STATUS_LABELS,
    type ApplicantStage,
    type VacancyStatus,
} from '@/constants/workspace';

type Tone = VacancyStatus | ApplicantStage | 'neutral';

const TONES: Record<Tone, { container: string; text: string; dot: string }> = {
  draft: { container: 'bg-surface-raised', text: 'text-muted', dot: '#a3aab3' },
  open: { container: 'bg-lime/50', text: 'text-carbon', dot: '#6f8f00' },
  paused: { container: 'bg-[#3d321a]', text: 'text-[#f5d9a6]', dot: '#e2b95f' },
  closed: { container: 'bg-surface-raised', text: 'text-muted', dot: '#a3aab3' },
  new: { container: 'bg-[#202d55]', text: 'text-[#b8c5ff]', dot: '#8ca0ff' },
  reviewing: { container: 'bg-[#332a43]', text: 'text-[#d3c3f5]', dot: '#a88be8' },
  shortlisted: { container: 'bg-lime/50', text: 'text-carbon', dot: '#6f8f00' },
  rejected: { container: 'bg-surface-raised', text: 'text-muted', dot: '#a3aab3' },
  neutral: { container: 'bg-surface-raised', text: 'text-muted', dot: '#a3aab3' },
};

type Props = {
  tone: Tone;
  label?: string;
};

export function StatusPill({ tone, label }: Props) {
  const palette = TONES[tone];
  const resolvedLabel =
    label ??
    (tone in VACANCY_STATUS_LABELS
      ? VACANCY_STATUS_LABELS[tone as VacancyStatus]
      : tone in STAGE_LABELS
        ? STAGE_LABELS[tone as ApplicantStage]
        : tone);

  return (
    <View
      className={`flex-row items-center gap-1.5 rounded-full px-2.5 py-1 ${palette.container}`}>
      <View
        style={{ backgroundColor: palette.dot }}
        className="h-1.5 w-1.5 rounded-full"
      />
      <Text
        className={`font-poppins text-[10px] font-semibold uppercase tracking-[0.8px] ${palette.text}`}>
        {resolvedLabel}
      </Text>
    </View>
  );
}
