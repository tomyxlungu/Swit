import Feather from '@react-native-vector-icons/feather';
import { Text, View } from 'react-native';

import type { AccentTone } from '@/components/ui';
import type { OnboardingSlide as OnboardingSlideData } from '@/constants/onboarding';

const ACCENTS: Record<
  AccentTone,
  { container: string; orb: string; dot: string }
> = {
  electric: {
    container: 'border-electric/20 bg-electric/10',
    orb: 'bg-electric/10',
    dot: 'bg-electric',
  },
  violet: {
    container: 'border-violet/20 bg-violet/10',
    orb: 'bg-violet/10',
    dot: 'bg-violet',
  },
  carbon: {
    container: 'border-white/10 bg-white/5',
    orb: 'bg-white/5',
    dot: 'bg-lime',
  },
};

const APPLICANTS = [
  { initials: 'MC', name: 'Maya Chen', detail: 'Portfolio · Just now', stage: 'New' },
  { initials: 'JL', name: 'Jordan Lee', detail: 'CV · 12 min ago', stage: 'Review' },
  { initials: 'AR', name: 'Alex Rivera', detail: 'Answers · 1h ago', stage: 'Interview' },
];

function VacancyPreview() {
  return (
    <View className="w-full rounded-[22px] border border-white/10 bg-surface p-4">
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-[14px] bg-lime">
          <Feather name="briefcase" size={17} color="#101114" />
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="font-poppins text-[13px] font-semibold text-white">
            Product designer
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-pt-serif text-[11px] text-mist/60">
            Design · Remote
          </Text>
        </View>
        <View className="rounded-full bg-lime/15 px-2.5 py-1">
          <Text className="font-poppins text-[9px] font-semibold text-lime">Open</Text>
        </View>
      </View>

      <View className="mt-4 flex-row items-center gap-2.5 rounded-[16px] bg-white/10 p-3">
        <Feather name="link" size={14} color="#c6f04a" />
        <View className="min-w-0 flex-1">
          <Text className="font-poppins text-[8px] font-medium uppercase tracking-[1px] text-mist/50">
            Your application link
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-poppins text-[10.5px] text-white">
            swit.app/product-designer
          </Text>
        </View>
        <Feather name="share-2" size={14} color="#c6f04a" />
      </View>
    </View>
  );
}

function ApplicantsPreview() {
  return (
  <View className="w-full rounded-[22px] border border-outline bg-surface p-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-poppins text-[13px] font-semibold text-mist">Applicants</Text>
        <View className="rounded-full bg-violet/10 px-2.5 py-1">
          <Text className="font-poppins text-[9px] font-semibold text-violet">12 new</Text>
        </View>
      </View>

      <View className="mt-3 gap-2">
        {APPLICANTS.map((applicant, index) => (
          <View key={applicant.name} className="flex-row items-center gap-2.5 rounded-[14px] bg-surface-raised px-3 py-2">
            <View className="h-8 w-8 items-center justify-center rounded-full bg-violet/10">
              <Text className="font-poppins text-[9px] font-semibold text-violet">
                {applicant.initials}
              </Text>
            </View>
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="font-poppins text-[10.5px] font-semibold text-mist">
                {applicant.name}
              </Text>
              <Text numberOfLines={1} className="font-pt-serif text-[9.5px] text-steel">
                {applicant.detail}
              </Text>
            </View>
            <Text
              className={`font-poppins text-[8.5px] font-semibold ${
                index === 0 ? 'text-[#b8c5ff]' : 'text-muted'
              }`}>
              {applicant.stage}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PipelinePreview() {
  return (
  <View className="w-full rounded-[22px] border border-outline bg-surface p-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-poppins text-[13px] font-semibold text-mist">Hiring pipeline</Text>
        <View className="flex-row items-center gap-1.5">
          <View className="h-1.5 w-1.5 rounded-full bg-electric" />
          <Text className="font-poppins text-[9px] font-medium text-steel">On track</Text>
        </View>
      </View>

      <View className="mt-5 flex-row items-start">
        {['Reviewed', 'Interview', 'Offer'].map((stage, index) => (
          <View key={stage} className="flex-1 flex-row items-start">
            <View className="items-center">
              <View
                className={`h-8 w-8 items-center justify-center rounded-full ${
                  index < 2 ? 'bg-electric' : 'bg-lime'
                }`}>
                {index < 2 ? (
                <Feather name="check" size={13} color="#ffffff" />
                ) : (
                  <Text className="font-poppins text-[10px] font-semibold text-carbon">3</Text>
                )}
              </View>
              <Text className="mt-2 font-poppins text-[8.5px] font-medium text-steel">{stage}</Text>
            </View>
            {index < 2 ? <View className="mx-1 mt-4 h-px flex-1 bg-outline" /> : null}
          </View>
        ))}
      </View>

        <View className="mt-5 flex-row items-center gap-3 rounded-[16px] bg-surface-raised p-3">
        <View className="h-9 w-9 items-center justify-center rounded-[12px] bg-lime/50">
            <Feather name="calendar" size={15} color="#eef0f2" />
        </View>
        <View>
          <Text className="font-poppins text-[9px] font-medium uppercase tracking-[0.8px] text-steel">
            Next interview
          </Text>
          <Text className="mt-0.5 font-poppins text-[11px] font-semibold text-mist">
            Maya · Today, 10:30
          </Text>
        </View>
      </View>
    </View>
  );
}

type Props = {
  slideId: OnboardingSlideData['id'];
  accent: AccentTone;
};

export function OnboardingVisual({ slideId, accent }: Props) {
  const styles = ACCENTS[accent];
  const label =
    slideId === 'discover'
      ? 'Example vacancy with a shareable application link'
      : slideId === 'organise'
        ? 'Example applicant list with candidate stages'
        : 'Example hiring pipeline with an upcoming interview';

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className={`relative h-[228px] items-center justify-center overflow-hidden rounded-[22px] border px-4 ${styles.container}`}>
      <View pointerEvents="none" className={`absolute -right-12 -top-14 h-36 w-36 rounded-full ${styles.orb}`} />
      <View pointerEvents="none" className={`absolute -bottom-16 -left-12 h-32 w-32 rounded-full ${styles.orb}`} />
      <View pointerEvents="none" className={`absolute right-7 top-7 h-2 w-2 rounded-full ${styles.dot}`} />

      <View className="w-full max-w-[340px]">
        {slideId === 'discover' ? (
          <VacancyPreview />
        ) : slideId === 'organise' ? (
          <ApplicantsPreview />
        ) : (
          <PipelinePreview />
        )}
      </View>
    </View>
  );
}
