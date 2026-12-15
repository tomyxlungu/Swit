import Feather, { type FeatherIconName } from '@react-native-vector-icons/feather';
import { useEffect, type ReactNode } from 'react';
import {
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export const fadeIn = (duration = 200) => FadeIn.duration(duration);
export const fadeOut = (duration = 160) => FadeOut.duration(duration);
export const rise = (index = 0) =>
  FadeInDown.delay(index * 65)
    .duration(360)
    .easing(Easing.out(Easing.cubic));
export const settle = LinearTransition.duration(220).easing(
  Easing.out(Easing.cubic),
);

type TapProps = Omit<PressableProps, 'children' | 'style'> & {
  children?: ReactNode;
  highlight?: boolean;
  highlightRadius?: number;
  pressScale?: number;
  style?: StyleProp<ViewStyle>;
  wrapperStyle?: StyleProp<ViewStyle>;
};

export function Tap({
  children,
  highlight = true,
  highlightRadius = 10,
  onPressIn,
  onPressOut,
  pressScale = 0.97,
  style,
  wrapperStyle,
  ...props
}: TapProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[wrapperStyle, animatedStyle]}>
      <Pressable
        {...props}
        onPressIn={(event) => {
          if (!reduceMotion) {
            // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are updated from input events.
            scale.value = withTiming(pressScale, { duration: 90 });
          }
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          if (!reduceMotion) {
            // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are updated from input events.
            scale.value = withSpring(1, { damping: 14, stiffness: 240 });
          }
          onPressOut?.(event);
        }}
        style={({ pressed }) => [
          style,
          pressed && highlight
            ? { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: highlightRadius }
            : null,
        ]}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

export function Chevron({ open, color }: { open: boolean; color: string }) {
  return (
    <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
      <Feather name="chevron-right" size={17} color={color} />
    </View>
  );
}

export function Collapsible({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  if (!open) return null;

  return (
    <Animated.View entering={fadeIn(170)} layout={settle}>
      {children}
    </Animated.View>
  );
}

export function Pulse({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  useEffect(() => {
    if (reduceMotion) return;

    // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are animation state.
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.52, { duration: 720 }),
        withTiming(1, { duration: 720 }),
      ),
      -1,
      true,
    );

    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}

export type { FeatherIconName };
