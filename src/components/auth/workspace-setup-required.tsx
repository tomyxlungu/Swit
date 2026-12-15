import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/auth';

export function WorkspaceSetupRequired() {
  const { signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = async () => {
    if (isSigningOut) return;

    setIsSigningOut(true);
    setError(null);
    try {
      await signOut();
    } catch (signOutError) {
      setError(
        signOutError instanceof Error
          ? signOutError.message
          : 'Could not sign you out. Please try again.',
      );
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-carbon" edges={['top', 'bottom']}>
      <View className="flex-1 justify-center px-6">
        <View className="w-full max-w-[460px] self-center rounded-[20px] border border-outline bg-surface p-6">
          <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.5px] text-lime">
            Account ready
          </Text>
          <Text className="mt-3 font-poppins text-[24px] font-semibold text-mist">
            Set up your workspace
          </Text>
          <Text className="mt-3 font-pt-serif text-[14px] leading-[22px] text-steel">
            You’re signed in. Company setup is not available yet, so your
            account cannot open the demo recruitment workspace. Your local
            workspace data remains unchanged.
          </Text>

          {error ? (
            <Text className="mt-4 font-poppins text-[12px] leading-[18px] text-[#ffb4ab]">
              {error}
            </Text>
          ) : null}

          <Pressable
            onPress={() => void handleSignOut()}
            disabled={isSigningOut}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
            className={`mt-6 h-12 items-center justify-center rounded-xl bg-electric ${
              isSigningOut ? 'opacity-60' : 'active:opacity-80'
            }`}>
            <Text className="font-poppins text-[13px] font-semibold text-white">
              {isSigningOut ? 'Signing out…' : 'Sign out'}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
