import Feather from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import {
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    Text,
    View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SoftGlow } from '@/components/ui';

type Props = PropsWithChildren<{
  title: string;
  emphasis: string;
  description?: string;
  footer: ReactNode;
}>;

export function AuthScreen({
  title,
  emphasis,
  description,
  footer,
  children,
}: Props) {
  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <View className="flex-1 overflow-hidden bg-carbon">
        <SoftGlow
          size={560}
          color="#2547e8"
          intensity={0.12}
          style={{ top: -300, left: '50%', marginLeft: -280 }}
        />
        <SoftGlow
          size={480}
          color="#c6f04a"
          intensity={0.035}
          style={{ bottom: -300, right: -180 }}
        />

        <KeyboardAvoidingView className="flex-1" behavior="padding">
          <ScrollView
            contentContainerStyle={{ flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}>
            <Animated.View
              entering={FadeInDown.duration(520)}
              className="flex-grow px-5 pb-6 pt-3">
              <View className="w-full max-w-[460px] flex-grow self-center">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3">
                    <View className="h-10 w-10 items-center justify-center rounded-[13px] bg-electric">
                      <Feather name="briefcase" size={19} color="#ffffff" />
                    </View>
                    <View>
                      <Text className="font-poppins text-[17px] font-bold tracking-[-0.4px] text-mist">
                        swit
                      </Text>
                      <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.4px] text-muted">
                        hiring, made simple
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={goBack}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                    hitSlop={8}
                    className="h-10 w-10 items-center justify-center rounded-full border border-outline bg-surface active:opacity-70">
                    <Feather name="arrow-left" size={17} color="#eef0f2" />
                  </Pressable>
                </View>

                <View className="mt-9">
                  <View className="flex-row items-center gap-2">
                    <View className="h-1.5 w-1.5 rounded-full bg-lime" />
                    <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.7px] text-muted">
                      secure account access
                    </Text>
                  </View>
                  <Text className="mt-2 font-poppins text-[29px] font-bold leading-[36px] tracking-[-0.9px] text-mist">
                    {title}
                  </Text>
                  <Text className="mt-0.5 font-pt-serif text-[22px] italic leading-[29px] text-mist">
                    {emphasis}
                    <Text className="text-lime">.</Text>
                  </Text>
                  {description ? (
                    <Text className="mt-2 max-w-[380px] font-pt-serif text-[13px] leading-[20px] text-muted">
                      {description}
                    </Text>
                  ) : null}
                </View>

                <View className="mt-6 rounded-[22px] border border-outline bg-surface p-5">
                  {children}
                </View>

                <View className="mt-auto pt-6">{footer}</View>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}
