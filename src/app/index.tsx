import { Redirect, router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IntroCopy, LoadingScreen, PrimaryButton, SoftGlow } from '@/components/ui';
import { useAuth } from '@/context/auth';

export default function WelcomeScreen() {
  const { user, isLoading, pendingVerificationEmail } = useAuth();

  if (isLoading) return <LoadingScreen label="Loading your account…" />;
  if (pendingVerificationEmail) return <Redirect href="/verify-email" />;
  if (user) return <Redirect href="/workspace-setup" />;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <View className="flex-1 overflow-hidden bg-carbon">
        <SoftGlow
          size={520}
          intensity={0.14}
          style={{ top: -230, left: '50%', marginLeft: -260 }}
        />
        <SoftGlow
          size={540}
          intensity={0.09}
          style={{ bottom: -300, left: '50%', marginLeft: -270 }}
        />

        <Animated.View
          entering={FadeInDown.duration(600).delay(120)}
          className="flex-1 justify-center px-6 pt-12">
          <View className="w-full max-w-[460px] self-center">
            <IntroCopy
              title="Welcome to"
              emphasis="Swit"
              lead="A better way to hire."
              description="Create a vacancy, share one simple application link, and bring every application into one organised workspace."
            />

            <View className="mt-8">
              <PrimaryButton label="let's go" onPress={() => router.push('/signup')} />

              <Pressable
                onPress={() => router.push('/login')}
                accessibilityRole="button"
                accessibilityLabel="Sign in to an existing account"
                className="mt-2 h-12 items-center justify-center active:opacity-70">
                <Text className="font-poppins text-[13px] font-medium text-steel">
                  I already have an account
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}
