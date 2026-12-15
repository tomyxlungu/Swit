import Feather, {
  type FeatherIconName,
} from '@react-native-vector-icons/feather';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  ZoomIn,
} from 'react-native-reanimated';

import { Tap } from '@/components/motion';
import { SWIT_COLORS } from '@/constants/theme';

type TabMeta = {
  label: string;
  icon: FeatherIconName;
};

const TAB_META: Record<string, TabMeta> = {
  home: { label: 'Home', icon: 'home' },
  vacancies: { label: 'Vacancies', icon: 'briefcase' },
  applicants: { label: 'Applicants', icon: 'users' },
  more: { label: 'More', icon: 'more-horizontal' },
};

const COLORS = SWIT_COLORS;

// Snappy, lightly bouncy: the indicator should feel like it has weight.
const INDICATOR_SPRING = { damping: 20, stiffness: 260, mass: 0.8 } as const;
const HIDE_SPRING = { damping: 22, stiffness: 220 } as const;

// How far the bar travels off-screen while the keyboard is open.
const HIDE_DISTANCE = 120;

/**
 * A floating bar would otherwise ride on top of the keyboard and cover the
 * content people are typing into, so it slides away while the keyboard is open.
 */
function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, () => setVisible(true));
    const hide = Keyboard.addListener(hideEvent, () => setVisible(false));

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return visible;
}

/** Pops in with a spring each time the value changes. */
function Badge({ value }: { value: string | number }) {
  return (
    <Animated.View
      key={String(value)}
      entering={ZoomIn.springify().damping(12)}
      style={styles.badge}>
      <Animated.Text maxFontSizeMultiplier={1.2} style={styles.badgeText}>
        {typeof value === 'number' && value > 99 ? '99+' : value}
      </Animated.Text>
    </Animated.View>
  );
}

function TabItem({
  meta,
  isActive,
  badge,
  accessibilityLabel,
  testID,
  onPress,
  onLongPress,
}: {
  meta: TabMeta;
  isActive: boolean;
  badge: string | number | null;
  accessibilityLabel: string;
  testID?: string;
  onPress: () => void;
  onLongPress: () => void;
}) {
  // One spring-driven value fades the colors and lifts the icon.
  const progress = useSharedValue(isActive ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(isActive ? 1 : 0, {
      damping: 16,
      stiffness: 260,
    });
  }, [isActive, progress]);

  const inactiveIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [1, 0], Extrapolation.CLAMP),
  }));

  const activeIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
  }));

  // Overshoot from the spring gives the icon a small pop on selection.
  const liftStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [0, -1]) },
      { scale: interpolate(progress.value, [0, 1], [1, 1.1]) },
    ],
  }));

  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      progress.value,
      [0, 1],
      [COLORS.muted, COLORS.mist],
    ),
  }));

  return (
    <Tap
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={{ top: 8, bottom: 8 }}
      testID={testID}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={accessibilityLabel}
      pressScale={0.94}
      highlight={false}
      wrapperStyle={styles.tabWrap}
      style={styles.tab}>
      <Animated.View style={[styles.iconBox, liftStyle]}>
        {/* Two stacked icons crossfade, which works with any icon set. */}
        <Animated.View style={inactiveIconStyle}>
          <Feather
            name={meta.icon}
            size={19}
            color={COLORS.muted}
            style={{ textShadowColor: COLORS.muted, textShadowRadius: 0.5 }}
          />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, activeIconStyle]}>
          <Feather
            name={meta.icon}
            size={19}
            color={COLORS.mist}
            style={{ textShadowColor: COLORS.mist, textShadowRadius: 0.5 }}
          />
        </Animated.View>
        {badge !== null ? <Badge value={badge} /> : null}
      </Animated.View>

      <Animated.Text
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
        style={[styles.label, labelStyle]}>
        {meta.label}
      </Animated.Text>
    </Tap>
  );
}

/**
 * Floating tab bar. A single soft indicator springs between tabs instead of
 * each tab swapping its own background, and the active tab is shown in mist.
 * Every tab shares the same width, so switching tabs never reflows the bar.
 *
 * Badges come from the standard `tabBarBadge` option, e.g. in your tabs layout:
 *   <Tabs.Screen name="applicants" options={{ tabBarBadge: newCount || undefined }} />
 */
export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const keyboardVisible = useKeyboardVisible();

  /* Keyboard: slide away and fade instead of unmounting ------------------- */
  const hidden = useSharedValue(0);

  useEffect(() => {
    hidden.value = withSpring(keyboardVisible ? 1 : 0, HIDE_SPRING);
  }, [keyboardVisible, hidden]);

  const hideStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.max(hidden.value, 0), 1),
    transform: [{ translateY: hidden.value * HIDE_DISTANCE }],
  }));

  /* Sliding indicator ----------------------------------------------------- */
  const visibleRoutes = state.routes.filter((route) => TAB_META[route.name]);
  const count = visibleRoutes.length;
  const activeKey = state.routes[state.index]?.key;
  const activeVisibleIndex = visibleRoutes.findIndex(
    (route) => route.key === activeKey,
  );

  const [rowWidth, setRowWidth] = useState(0);
  const x = useSharedValue(0);
  const tabWidth = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (rowWidth === 0 || count === 0 || activeVisibleIndex < 0) return;

    const width = rowWidth / count;
    const target = activeVisibleIndex * width;
    tabWidth.value = width;

    if (!placed.current) {
      // First layout: put it in place without animating from the left edge.
      x.value = target;
      placed.current = true;
    } else {
      x.value = withSpring(target, INDICATOR_SPRING);
    }
  }, [rowWidth, count, activeVisibleIndex, x, tabWidth]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: tabWidth.value,
    transform: [{ translateX: x.value }],
  }));

  return (
    <Animated.View
      pointerEvents={keyboardVisible ? 'none' : 'box-none'}
      importantForAccessibility={
        keyboardVisible ? 'no-hide-descendants' : 'auto'
      }
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom - 6, 12) },
        hideStyle,
      ]}>
      <View accessibilityRole="tablist" style={styles.bar}>
        <View
          style={styles.row}
          onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}>
          {activeVisibleIndex >= 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.indicator, indicatorStyle]}
            />
          ) : null}

          {visibleRoutes.map((route) => {
            const meta = TAB_META[route.name];
            const options = descriptors[route.key]?.options;
            const rawBadge = options?.tabBarBadge;
            const hasBadge =
              rawBadge !== undefined &&
              rawBadge !== null &&
              rawBadge !== 0 &&
              rawBadge !== '';
            const isActive = route.key === activeKey;

            const baseLabel = options?.tabBarAccessibilityLabel ?? meta.label;
            const accessibilityLabel = hasBadge
              ? `${baseLabel}, ${rawBadge} new`
              : baseLabel;

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isActive && !event.defaultPrevented) {
                void Haptics.selectionAsync();
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({ type: 'tabLongPress', target: route.key });
            };

            return (
              <TabItem
                key={route.key}
                meta={meta}
                isActive={isActive}
                badge={hasBadge ? (rawBadge as string | number) : null}
                accessibilityLabel={accessibilityLabel}
                testID={options?.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
              />
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
    bottom: 0,
    left: 0,
    paddingHorizontal: 16,
    position: 'absolute',
    right: 0,
  },
  bar: {
    alignSelf: 'center',
    backgroundColor: COLORS.steel,
    borderColor: COLORS.outline,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 6,
    height: 64,
    maxWidth: 460,
    padding: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    width: '100%',
  },
  row: { flex: 1, flexDirection: 'row' },
  indicator: {
    backgroundColor: COLORS.steelRaised,
    borderRadius: 16,
    bottom: 0,
    left: 0,
    position: 'absolute',
    top: 0,
  },
  tabWrap: { flex: 1 },
  tab: {
    alignItems: 'center',
    flex: 1,
    gap: 3,
    justifyContent: 'center',
  },
  iconBox: { height: 19, width: 19 },
  label: {
    fontFamily: 'Poppins',
    fontSize: 10,
    fontWeight: '600',
  },
  badge: {
    alignItems: 'center',
    backgroundColor: COLORS.mist,
    borderRadius: 8,
    height: 16,
    justifyContent: 'center',
    minWidth: 16,
    paddingHorizontal: 4,
    position: 'absolute',
    right: -10,
    top: -7,
  },
  badgeText: {
    color: COLORS.carbon,
    fontFamily: 'Poppins',
    fontSize: 10,
    fontWeight: '700',
  },
});
