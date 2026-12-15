import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import Animated, {
    Easing,
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withTiming,
} from 'react-native-reanimated';

import { useWorkspace } from '@/context/workspace';

// Leave enough time to read the lockup, but never uncover a loading app.
const MIN_HOLD_MS = 900;
const EXIT_MS = 420;

export function BrandSplash() {
  const { isLoading } = useWorkspace();
  const [minimumHoldFinished, setMinimumHoldFinished] = useState(false);
  const [visible, setVisible] = useState(true);

  const overlayOpacity = useSharedValue(1);
  const contentScale = useSharedValue(1);
  const copyProgress = useSharedValue(0);

  useEffect(() => {
    const timer = setTimeout(() => setMinimumHoldFinished(true), MIN_HOLD_MS);

    // The mark is already centered in the native splash. Only the copy enters,
    // so the native-to-JS handoff has no jump, flash, or second logo animation.
    copyProgress.value = withDelay(
      120,
      withTiming(1, {
        duration: 460,
        easing: Easing.out(Easing.cubic),
      }),
    );

    return () => clearTimeout(timer);
  }, [copyProgress]);

  useEffect(() => {
    if (isLoading || !minimumHoldFinished) return;

    contentScale.value = withTiming(1.035, {
      duration: EXIT_MS,
      easing: Easing.inOut(Easing.quad),
    });
    overlayOpacity.value = withTiming(
      0,
      {
        duration: EXIT_MS,
        easing: Easing.inOut(Easing.quad),
      },
      (finished) => {
        if (finished) {
          runOnJS(setVisible)(false);
        }
      },
    );
  }, [contentScale, isLoading, minimumHoldFinished, overlayOpacity]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ scale: contentScale.value }],
  }));

  const copyStyle = useAnimatedStyle(() => ({
    opacity: copyProgress.value,
    transform: [{ translateY: (1 - copyProgress.value) * 10 }],
  }));

  if (!visible) return null;

  return (
    <Animated.View
      style={[styles.overlay, overlayStyle]}
      accessible
      accessibilityLabel="Swit"
      accessibilityHint="Loading your workspace">
      <StatusBar style="light" />

      <Animated.View style={[styles.content, contentStyle]}>
        <Image
          source={require('../../../assets/images/splash-icon.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        <Animated.View style={[styles.wordmark, copyStyle]}>
          <View className="flex-row items-baseline">
            <Text
              accessibilityRole="header"
              className="font-poppins text-[38px] font-bold leading-[44px] text-mist">
              swit
            </Text>
            <View className="mb-1 ml-1 h-2 w-2 rounded-full bg-lime" />
          </View>
          <Text className="mt-1 font-pt-serif text-[15px] text-mist/60">
            A better way to hire
          </Text>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    backgroundColor: '#101114',
  },
  content: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 88,
    height: 88,
  },
  wordmark: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    marginTop: 64,
    alignItems: 'center',
  },
});
