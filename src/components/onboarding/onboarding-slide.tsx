import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import type { AccentTone } from '@/components/ui';
import type { OnboardingSlide as OnboardingSlideData } from '@/constants/onboarding';

import { OnboardingVisual } from './onboarding-visual';

const ACCENT_TEXT: Record<AccentTone, string> = {
  electric: 'text-electric',
  violet: 'text-violet',
  carbon: 'text-mist',
};

const ACCENT_DOT: Record<AccentTone, string> = {
  electric: 'bg-electric',
  violet: 'bg-violet',
  carbon: 'bg-surface-raised',
};

type Props = {
  slide: OnboardingSlideData;
};

export function OnboardingSlide({ slide }: Props) {
  return (
    <Animated.View entering={FadeInDown.duration(420)} className="w-full">
      <View className="mb-3 flex-row items-center gap-2">
        <View className={`h-1.5 w-1.5 rounded-full ${ACCENT_DOT[slide.accent]}`} />
        <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.6px] text-muted">
          {slide.eyebrow}
        </Text>
      </View>

      <OnboardingVisual slideId={slide.id} accent={slide.accent} />

      <View className="mt-5">
        <Text
          accessibilityRole="header"
          className="font-poppins text-[26px] font-bold leading-[31px] tracking-[-0.7px] text-mist">
          {slide.title}
        </Text>
        <Text className="mt-0.5 font-pt-serif text-[28px] font-bold italic leading-[34px] text-mist">
          {slide.emphasis}
          <Text className={ACCENT_TEXT[slide.accent]}>.</Text>
        </Text>

        <Text className="mt-3 font-poppins text-[12px] font-semibold leading-[18px] text-lime">
          {slide.lead}
        </Text>
        <Text className="mt-1 font-pt-serif text-[13px] leading-[20px] text-muted">
          {slide.description}
        </Text>
      </View>
    </Animated.View>
  );
}
