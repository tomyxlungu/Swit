import Feather from '@react-native-vector-icons/feather';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingSlide, PaginationDots } from '@/components/onboarding';
import { LoadingScreen, PrimaryButton } from '@/components/ui';
import { ONBOARDING_SLIDES } from '@/constants/onboarding';
import { useAuth } from '@/context/auth';

type FinishAction = 'next' | 'skip';

export default function OnboardingScreen() {
  const { user, isLoading, completeOnboarding } = useAuth();
  const [index, setIndex] = useState(0);
  const [finishingAction, setFinishingAction] = useState<FinishAction | null>(
    null,
  );
  const isLast = index === ONBOARDING_SLIDES.length - 1;
  const slide = ONBOARDING_SLIDES[index];
  const finishing = finishingAction !== null;

  if (isLoading) return <LoadingScreen label="Loading your account…" />;
  if (!user) return <Redirect href="/login" />;

  const finish = async (action: FinishAction) => {
    if (finishing) return;

    setFinishingAction(action);
    try {
      await completeOnboarding();
    } catch (error) {
      console.warn('Could not save onboarding progress.', error);
    } finally {
      router.replace('/home');
      setFinishingAction(null);
    }
  };

  const goToSlide = (nextIndex: number) => {
    if (finishing) return;

    setIndex(Math.max(0, Math.min(nextIndex, ONBOARDING_SLIDES.length - 1)));
  };

  const handleNext = () => {
    if (finishing) return;

    if (isLast) {
      void finish('next');
      return;
    }

    goToSlide(index + 1);
  };

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <View className="flex-1 overflow-hidden bg-carbon">
        <View className="px-5 pt-1">
          <View className="w-full max-w-[460px] flex-row items-center justify-between self-center">
            <View className="flex-row items-center gap-2.5">
              <View className="h-9 w-9 items-center justify-center rounded-[12px] bg-electric">
                <Text className="font-poppins text-[17px] font-bold text-white">S</Text>
              </View>
              <Text className="font-poppins text-[19px] font-bold tracking-[-0.5px] text-mist">
                Swit
              </Text>
            </View>

            <Pressable
              onPress={() => void finish('skip')}
              disabled={finishing}
              accessibilityRole="button"
              accessibilityLabel="Skip onboarding"
              accessibilityState={{ disabled: finishing, busy: finishingAction === 'skip' }}
              hitSlop={8}
              className={`h-11 min-w-[72px] flex-row items-center justify-center gap-2 rounded-full px-3 ${
                finishing ? 'opacity-60' : 'active:bg-white/5'
              }`}>
              {finishingAction === 'skip' ? (
                  <ActivityIndicator size="small" color="#a3aab3" />
              ) : (
                <>
                  <Text className="font-poppins text-[12px] font-medium text-steel">
                    Skip tour
                  </Text>
                  <Feather name="arrow-right" size={13} color="#a3aab3" />
                </>
              )}
            </Pressable>
          </View>
        </View>

        <View className="flex-1 px-5">
          <View className="w-full max-w-[460px] flex-1 self-center">
            <ScrollView
              key={slide.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                 flexGrow: 1,
                 justifyContent: 'center',
                 paddingVertical: 18,
              }}>
              <OnboardingSlide slide={slide} />
            </ScrollView>
          </View>
        </View>

        <View className="px-5 pb-2 pt-1">
          <View className="w-full max-w-[460px] self-center">
            <View className="mb-1 flex-row items-center justify-between">
              <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.4px] text-muted">
                Step {String(index + 1).padStart(2, '0')} /{' '}
                {String(ONBOARDING_SLIDES.length).padStart(2, '0')}
              </Text>
              <Text className="font-pt-serif text-[10px] text-muted">
                Hiring, without the noise.
              </Text>
            </View>

            <PaginationDots
              count={ONBOARDING_SLIDES.length}
              activeIndex={index}
              onSelect={goToSlide}
              disabled={finishing}
            />

            <View className="mt-1 flex-row gap-3">
              {index > 0 ? (
                <Pressable
                  onPress={() => goToSlide(index - 1)}
                  disabled={finishing}
                  accessibilityRole="button"
                  accessibilityLabel="Go to previous step"
                  accessibilityState={{ disabled: finishing }}
                  className={`h-[56px] w-[56px] items-center justify-center rounded-[16px] border border-outline bg-surface ${
                    finishing ? 'opacity-50' : 'active:opacity-70'
                  }`}>
                  <Feather name="arrow-left" size={19} color="#eef0f2" />
                </Pressable>
              ) : null}

              <View className="flex-1">
                <PrimaryButton
                  label={isLast ? 'Start hiring' : 'Continue'}
                  onPress={handleNext}
                  loading={finishingAction === 'next'}
                  disabled={finishing}
                />
              </View>
            </View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
