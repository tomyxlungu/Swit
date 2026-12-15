import Feather, {
  type FeatherIconName,
} from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Badge } from 'react-native-paper';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/workspace';
import { SWIT_COLORS } from '@/constants/theme';
import type { Applicant, Vacancy } from '@/constants/workspace';
import { useAuth } from '@/context/auth';
import { useWorkspace } from '@/context/workspace';

const COLORS = { ...SWIT_COLORS, border: SWIT_COLORS.outline };

type Href = '/applicants' | '/vacancies';
type Tone = 'lime' | 'violet' | 'steel';

type AttentionTask = {
  id: string;
  icon: FeatherIconName;
  title: string;
  detail: string;
  count: number;
  tone: Tone;
  href: Href;
};

type RecentApplication = {
  applicant: Applicant;
  vacancy: Vacancy;
  appliedAt: number;
};

const TONES: Record<Tone, { fg: string; bg: string }> = {
  lime: { fg: COLORS.lime, bg: '#303c18' },
  violet: { fg: COLORS.violet, bg: '#342a44' },
  steel: { fg: COLORS.muted, bg: COLORS.steelRaised },
};

const RECENT_LIMIT = 5;

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function greetingForHour(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function plural(count: number, one: string, many = `${one}s`) {
  return count === 1 ? one : many;
}

function formatActivityDate(timestamp: number) {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function formatStage(stage: string) {
  const label = stage.replace(/[_-]+/g, ' ').trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function toneForStage(stage: string): Tone {
  if (stage === 'new') return 'lime';
  if (stage === 'shortlisted') return 'violet';
  return 'steel';
}

/* -------------------------------------------------------------------------- */
/* Motion primitives                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Pressable with a physical press response: it dips slightly on touch and
 * springs back on release. Motion is skipped when the device asks for
 * reduced motion; the soft fill still shows.
 */
type TapProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  wrapperStyle?: StyleProp<ViewStyle>;
  pressScale?: number;
};

function Tap({
  children,
  style,
  wrapperStyle,
  pressScale = 0.98,
  onPressIn,
  onPressOut,
  ...rest
}: TapProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[wrapperStyle, animatedStyle]}>
      <Pressable
        {...rest}
        onPressIn={(event) => {
          if (!reduced) {
            // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are intentionally mutated from input handlers.
            scale.value = withTiming(pressScale, { duration: 90 });
          }
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          if (!reduced) {
            // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are intentionally mutated from input handlers.
            scale.value = withSpring(1, { damping: 14, stiffness: 240 });
          }
          onPressOut?.(event);
        }}
        style={({ pressed }) => [style, pressed && styles.pressed]}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

/** One orchestrated entrance: blocks rise and fade in, staggered by index. */
function Reveal({ index, children }: { index: number; children: ReactNode }) {
  const reduced = useReducedMotion();

  return (
    <Animated.View
      entering={
        reduced
          ? undefined
          : FadeInDown.delay(index * 70)
              .duration(380)
              .easing(Easing.out(Easing.cubic))
      }>
      {children}
    </Animated.View>
  );
}

/** Number that counts up to its value (and from the old value on change). */
function CountUp({
  value,
  style,
}: {
  value: number;
  style: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const from = useRef(0);
  const [display, setDisplay] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      from.current = value;
      const frame = requestAnimationFrame(() => setDisplay(value));
      return () => cancelAnimationFrame(frame);
    }

    const start = Date.now() + 200;
    const duration = 700;
    const origin = from.current;
    let frame = 0;

    const tick = () => {
      const t = Math.max(0, Math.min((Date.now() - start) / duration, 1));
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(origin + (value - origin) * eased));

      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={style}>
      {display}
    </Text>
  );
}

/* -------------------------------------------------------------------------- */
/* Building blocks                                                            */
/* -------------------------------------------------------------------------- */

/** Notion-style property tag: small, tinted, no border. */
function Tag({ label, tone }: { label: string; tone: Tone }) {
  return (
    <View style={[styles.tag, { backgroundColor: TONES[tone].bg }]}>
      <Text style={[styles.tagText, { color: TONES[tone].fg }]}>{label}</Text>
    </View>
  );
}

/** Collapsible section, like a Notion toggle heading. */
function Section({
  title,
  count,
  action,
  onAction,
  children,
}: {
  title: string;
  count?: number;
  action?: string;
  onAction?: () => void;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(true);
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = reduced
      ? open
        ? 0
        : -90
      : withTiming(open ? 0 : -90, {
          duration: 200,
          easing: Easing.out(Easing.cubic),
        });
  }, [open, reduced, rotation]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View
      layout={reduced ? undefined : LinearTransition.duration(220)}
      style={styles.section}>
      <View style={styles.sectionHeader}>
        <Tap
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`${title}, ${open ? 'collapse' : 'expand'}`}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => setOpen((value) => !value)}
          pressScale={0.96}
          wrapperStyle={styles.sectionToggleWrap}
          style={styles.sectionToggle}>
          <Animated.View style={chevronStyle}>
            <Feather name="chevron-down" size={16} color={COLORS.muted} />
          </Animated.View>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {title}
          </Text>
          {count !== undefined && count > 0 ? (
            <Text style={styles.sectionCount}>{count}</Text>
          ) : null}
        </Tap>

        {action && onAction ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={onAction}>
            <Text style={styles.sectionAction}>{action}</Text>
          </Pressable>
        ) : null}
      </View>

      {open ? (
        <Animated.View
          entering={reduced ? undefined : FadeIn.duration(200)}
          exiting={reduced ? undefined : FadeOut.duration(120)}
          style={styles.sectionBody}>
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function Stat({
  label,
  value,
  accent = COLORS.mist,
  isFirst,
  onPress,
}: {
  label: string;
  value: number;
  accent?: string;
  isFirst?: boolean;
  onPress: () => void;
}) {
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}. Open`}
      onPress={onPress}
      pressScale={0.97}
      wrapperStyle={styles.statWrap}
      style={[styles.stat, !isFirst && styles.statDivider]}>
      <Text numberOfLines={1} style={styles.statLabel}>
        {label}
      </Text>
      <CountUp value={value} style={[styles.statValue, { color: accent }]} />
    </Tap>
  );
}

/** Thin segmented bar that sweeps in from the left once data is ready. */
function PipelineBar({
  segments,
}: {
  segments: { key: string; label: string; count: number; tone: Tone }[];
}) {
  const reduced = useReducedMotion();
  const barWidth = useSharedValue(0);
  const progress = useSharedValue(reduced ? 1 : 0);
  const visible = segments.filter((segment) => segment.count > 0);
  const hasData = visible.length > 0;

  useEffect(() => {
    if (!hasData) return;
    progress.value = reduced
      ? 1
      : withDelay(
          300,
          withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }),
        );
  }, [hasData, reduced, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: barWidth.value * progress.value,
  }));

  if (!hasData) return null;

  return (
    <View
      accessible
      accessibilityLabel={`Pipeline: ${visible
        .map((segment) => `${segment.count} ${segment.label}`)
        .join(', ')}`}
      style={styles.pipeline}>
      <View
        style={styles.pipelineBar}
        onLayout={(event) => {
          barWidth.value = event.nativeEvent.layout.width;
        }}>
        <Animated.View style={[styles.pipelineFill, fillStyle]}>
          {visible.map((segment) => (
            <View
              key={segment.key}
              style={{
                backgroundColor: TONES[segment.tone].fg,
                flex: segment.count,
                opacity: segment.tone === 'steel' ? 0.45 : 1,
              }}
            />
          ))}
        </Animated.View>
      </View>
      <View style={styles.pipelineLegend}>
        {visible.map((segment) => (
          <View key={segment.key} style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                {
                  backgroundColor: TONES[segment.tone].fg,
                  opacity: segment.tone === 'steel' ? 0.45 : 1,
                },
              ]}
            />
            <Text style={styles.legendText}>
              {segment.count} {segment.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function AttentionRow({
  task,
  isLast,
}: {
  task: AttentionTask;
  isLast: boolean;
}) {
  const tone = TONES[task.tone];

  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={`${task.title}. ${task.detail}. Open ${
        task.href === '/applicants' ? 'applicants' : 'vacancies'
      }`}
      onPress={() => router.push(task.href)}
      style={[styles.row, !isLast && styles.rowDivider]}>
      <View style={[styles.rowIcon, { backgroundColor: tone.bg }]}>
        <Feather name={task.icon} size={16} color={tone.fg} />
      </View>

      <View style={styles.rowText}>
        <Text numberOfLines={1} style={styles.rowTitle}>
          {task.title}
        </Text>
        <Text numberOfLines={1} style={styles.rowDetail}>
          {task.detail}
        </Text>
      </View>

      <Text style={[styles.rowCount, { color: tone.fg }]}>{task.count}</Text>
      <Feather
        name="chevron-right"
        size={16}
        color={COLORS.muted}
        style={styles.rowChevron}
      />
    </Tap>
  );
}

function RecentActivityRow({
  activity,
  isLast,
}: {
  activity: RecentApplication;
  isLast: boolean;
}) {
  const { applicant, vacancy, appliedAt } = activity;

  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={`${applicant.name} applied for ${vacancy.title}, ${formatActivityDate(appliedAt)}. Open vacancy`}
      onPress={() =>
        router.push({
          pathname: '/vacancy/[id]',
          params: { id: vacancy.id },
        })
      }
      style={[styles.activityRow, !isLast && styles.activityRowDivider]}>
      <View style={styles.activityAvatar}>
        <Avatar name={applicant.name} size={40} />
      </View>

      <View style={styles.rowText}>
        <View style={styles.activityTop}>
          <Text numberOfLines={1} style={[styles.rowTitle, styles.flex]}>
            {applicant.name}
          </Text>
          <Text style={styles.rowDate}>{formatActivityDate(appliedAt)}</Text>
        </View>
        <Text numberOfLines={1} style={styles.activityRole}>
          Applied for {vacancy.title}
        </Text>
        <View style={styles.activityTag}>
          <Tag
            label={formatStage(applicant.stage)}
            tone={toneForStage(applicant.stage)}
          />
        </View>
      </View>
    </Tap>
  );
}

/** Notion callout shown when the workspace has no vacancies yet. */
function FirstVacancyCallout() {
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel="Create your first vacancy"
      onPress={() => router.push('/vacancies')}
      style={styles.callout}>
      <View style={[styles.rowIcon, { backgroundColor: TONES.lime.bg }]}>
        <Feather name="briefcase" size={16} color={COLORS.lime} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>Create your first vacancy</Text>
        <Text style={styles.calloutDetail}>
          Build an application form, share the link, and applicants will show
          up here.
        </Text>
      </View>
      <Feather name="chevron-right" size={16} color={COLORS.muted} />
    </Tap>
  );
}

/* -------------------------------------------------------------------------- */
/* Loading skeleton                                                           */
/* -------------------------------------------------------------------------- */

function Pulse({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(reduced ? 0.8 : 0.55);

  useEffect(() => {
    if (reduced) return;
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 750 }),
        withTiming(0.55, { duration: 750 }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}

function LoadingState() {
  return (
    <View
      accessible
      accessibilityLabel="Loading your recruitment overview"
      accessibilityRole="progressbar">
      <Pulse>
        <View style={styles.skeletonStats} />
        <View style={styles.skeletonHeading} />
        {[0, 1, 2].map((key) => (
          <View key={key} style={styles.skeletonRow}>
            <View style={styles.skeletonIcon} />
            <View style={styles.skeletonLines}>
              <View style={[styles.skeletonLine, { width: '55%' }]} />
              <View style={[styles.skeletonLine, { width: '35%' }]} />
            </View>
          </View>
        ))}
      </Pulse>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Screen                                                                     */
/* -------------------------------------------------------------------------- */

export default function HomeScreen() {
  const reduced = useReducedMotion();
  const { user } = useAuth();
  const { vacancies, applicants, unreadNotificationCount, isLoading } =
    useWorkspace();
  const firstName = user?.name.trim().split(/\s+/)[0] || 'there';

  const applicantStats = useMemo(() => {
    let newApplicants = 0;
    let shortlisted = 0;

    for (const applicant of applicants) {
      if (applicant.stage === 'new') newApplicants += 1;
      else if (applicant.stage === 'shortlisted') shortlisted += 1;
    }

    return {
      newApplicants,
      shortlisted,
      other: applicants.length - newApplicants - shortlisted,
    };
  }, [applicants]);

  const vacancyStats = useMemo(() => {
    let open = 0;
    let paused = 0;
    let drafts = 0;

    for (const vacancy of vacancies) {
      if (vacancy.status === 'open') open += 1;
      else if (vacancy.status === 'paused') paused += 1;
      else if (vacancy.status === 'draft') drafts += 1;
    }

    return { open, paused, drafts };
  }, [vacancies]);

  const vacanciesById = useMemo(
    () => new Map(vacancies.map((vacancy) => [vacancy.id, vacancy])),
    [vacancies],
  );

  const recentApplications = useMemo(() => {
    const recent: RecentApplication[] = [];

    for (const applicant of applicants) {
      const appliedAt = Date.parse(applicant.appliedAt);
      const vacancy = vacanciesById.get(applicant.vacancyId);

      if (Number.isNaN(appliedAt) || !vacancy) continue;
      recent.push({ applicant, vacancy, appliedAt });
    }

    return recent
      .sort((left, right) => right.appliedAt - left.appliedAt)
      .slice(0, RECENT_LIMIT);
  }, [applicants, vacanciesById]);

  const attentionTasks = useMemo(() => {
    const tasks: AttentionTask[] = [];

    if (applicantStats.newApplicants > 0) {
      tasks.push({
        id: 'new-applicants',
        icon: 'inbox',
        title: 'New applicants',
        detail: 'Waiting for a first review',
        count: applicantStats.newApplicants,
        tone: 'lime',
        href: '/applicants',
      });
    }

    if (applicantStats.shortlisted > 0) {
      tasks.push({
        id: 'shortlisted',
        icon: 'star',
        title: 'Shortlisted candidates',
        detail: 'Ready for your next decision',
        count: applicantStats.shortlisted,
        tone: 'violet',
        href: '/applicants',
      });
    }

    const vacanciesNeedingAttention = vacancyStats.paused + vacancyStats.drafts;
    if (vacanciesNeedingAttention > 0) {
      const detail = [
        vacancyStats.paused > 0 ? `${vacancyStats.paused} paused` : null,
        vacancyStats.drafts > 0
          ? `${vacancyStats.drafts} ${plural(vacancyStats.drafts, 'draft')}`
          : null,
      ]
        .filter(Boolean)
        .join(', ');

      tasks.push({
        id: 'vacancies',
        icon: 'briefcase',
        title: 'Vacancies need a check',
        detail,
        count: vacanciesNeedingAttention,
        tone: 'steel',
        href: '/vacancies',
      });
    }

    return tasks;
  }, [applicantStats, vacancyStats]);

  const summary = useMemo(() => {
    if (isLoading) return ' ';
    if (vacancies.length === 0) return 'Your workspace is ready for its first role.';
    if (applicantStats.newApplicants > 0) {
      return `${applicantStats.newApplicants} new ${plural(
        applicantStats.newApplicants,
        'applicant',
      )} to review across ${vacancyStats.open} open ${plural(
        vacancyStats.open,
        'role',
      )}.`;
    }
    if (vacancyStats.open > 0) {
      return `Nothing waiting for review across ${vacancyStats.open} open ${plural(
        vacancyStats.open,
        'role',
      )}.`;
    }
    return 'No roles are open right now.';
  }, [isLoading, vacancies.length, applicantStats.newApplicants, vacancyStats.open]);

  const isEmptyWorkspace = !isLoading && vacancies.length === 0;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        style={styles.flex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          {/* Header ------------------------------------------------------- */}
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text numberOfLines={1} style={styles.greeting}>
                {greetingForHour(new Date().getHours())}, {firstName}
              </Text>
              <Text accessibilityRole="header" style={styles.title}>
                Hiring overview
              </Text>
              {/* Re-keyed so a changed summary fades in instead of snapping. */}
              <Animated.Text
                key={summary}
                entering={reduced ? undefined : FadeIn.duration(260)}
                style={styles.summary}>
                {summary}
              </Animated.Text>
            </View>

            <Tap
              accessibilityRole="button"
              accessibilityLabel={
                unreadNotificationCount > 0
                  ? `Notifications, ${unreadNotificationCount} unread`
                  : 'Notifications'
              }
              onPress={() => router.push('/notifications')}
              pressScale={0.92}
              style={styles.bellButton}>
              <Feather name="bell" size={19} color={COLORS.mist} />
              {unreadNotificationCount > 0 ? (
                // Keyed by count so the badge pops each time it changes.
                <Animated.View
                  key={unreadNotificationCount}
                  entering={
                    reduced ? undefined : ZoomIn.springify().damping(12)
                  }
                  style={styles.bellBadge}>
                  <Badge size={16}>
                    {unreadNotificationCount > 99
                      ? '99+'
                      : unreadNotificationCount}
                  </Badge>
                </Animated.View>
              ) : null}
            </Tap>
          </View>

          {isLoading ? (
            <LoadingState />
          ) : isEmptyWorkspace ? (
            <Reveal index={0}>
              <View style={styles.firstRun}>
                <FirstVacancyCallout />
              </View>
            </Reveal>
          ) : (
            <>
              {/* Snapshot ------------------------------------------------- */}
              <Reveal index={0}>
                <View style={styles.snapshot}>
                  <View style={styles.statsRow}>
                    <Stat
                      isFirst
                      label="Active roles"
                      value={vacancyStats.open}
                      onPress={() => router.push('/vacancies')}
                    />
                    <Stat
                      label="Applicants"
                      value={applicants.length}
                      onPress={() => router.push('/applicants')}
                    />
                    <Stat
                      label="To review"
                      value={applicantStats.newApplicants}
                      accent={
                        applicantStats.newApplicants > 0
                          ? COLORS.lime
                          : COLORS.mist
                      }
                      onPress={() => router.push('/applicants')}
                    />
                  </View>
                  <PipelineBar
                    segments={[
                      {
                        key: 'new',
                        label: 'new',
                        count: applicantStats.newApplicants,
                        tone: 'lime',
                      },
                      {
                        key: 'shortlisted',
                        label: 'shortlisted',
                        count: applicantStats.shortlisted,
                        tone: 'violet',
                      },
                      {
                        key: 'other',
                        label: 'in progress',
                        count: applicantStats.other,
                        tone: 'steel',
                      },
                    ]}
                  />
                </View>
              </Reveal>

              {/* Needs attention ----------------------------------------- */}
              <Reveal index={1}>
                <Section title="Needs attention" count={attentionTasks.length}>
                  {attentionTasks.length > 0 ? (
                    attentionTasks.map((task, index) => (
                      <AttentionRow
                        key={task.id}
                        task={task}
                        isLast={index === attentionTasks.length - 1}
                      />
                    ))
                  ) : (
                    <View style={styles.row}>
                      <View
                        style={[
                          styles.rowIcon,
                          { backgroundColor: TONES.lime.bg },
                        ]}>
                        <Feather name="check" size={16} color={COLORS.lime} />
                      </View>
                      <View style={styles.rowText}>
                        <Text style={styles.rowTitle}>
                          You’re all caught up
                        </Text>
                        <Text style={styles.rowDetail}>
                          No open actions in your workspace
                        </Text>
                      </View>
                    </View>
                  )}
                </Section>
              </Reveal>

              {/* Recent activity ----------------------------------------- */}
              <Reveal index={2}>
                <Section
                  title="Recent activity"
                  action={
                    recentApplications.length > 0 ? 'All applicants' : undefined
                  }
                  onAction={
                    recentApplications.length > 0
                      ? () => router.push('/applicants')
                      : undefined
                  }>
                  {recentApplications.length > 0 ? (
                    recentApplications.map((activity, index) => (
                      <RecentActivityRow
                        key={activity.applicant.id}
                        activity={activity}
                        isLast={index === recentApplications.length - 1}
                      />
                    ))
                  ) : (
                    <Text style={styles.emptyText}>
                      Share a vacancy link and new applications will appear
                      here.
                    </Text>
                  )}
                </Section>
              </Reveal>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/* -------------------------------------------------------------------------- */
/* Styles (4pt spacing grid)                                                  */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { backgroundColor: COLORS.carbon, flex: 1 },
  scrollContent: {
    paddingBottom: 144,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  content: { alignSelf: 'center', maxWidth: 460, width: '100%' },

  // Notion-style hover/press state: a soft raised fill.
  pressed: { backgroundColor: COLORS.steelRaised },

  /* Header */
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerText: { flex: 1, minWidth: 0, paddingRight: 12 },
  greeting: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '500',
  },
  title: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 40,
    marginTop: 2,
  },
  summary: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 4,
  },
  bellButton: {
    alignItems: 'center',
    borderRadius: 10,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  bellBadge: { position: 'absolute', right: 0, top: 2 },

  /* Snapshot */
  snapshot: {
    borderColor: COLORS.border,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 24,
    overflow: 'hidden',
  },
  statsRow: { flexDirection: 'row' },
  statWrap: { flex: 1, minWidth: 0 },
  stat: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  statDivider: {
    borderLeftColor: COLORS.border,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  statLabel: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 11,
    fontWeight: '500',
  },
  statValue: {
    fontFamily: 'Poppins',
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 36,
    marginTop: 2,
  },

  /* Pipeline */
  pipeline: {
    borderTopColor: COLORS.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pipelineBar: { borderRadius: 3, height: 6, overflow: 'hidden' },
  pipelineFill: { flexDirection: 'row', gap: 2, height: 6 },
  pipelineLegend: {
    columnGap: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
    rowGap: 4,
  },
  legendItem: { alignItems: 'center', flexDirection: 'row' },
  legendDot: { borderRadius: 3, height: 6, marginRight: 6, width: 6 },
  legendText: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 11,
    fontWeight: '500',
  },

  /* Sections */
  section: { marginTop: 28 },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionToggleWrap: { marginLeft: -4 },
  sectionToggle: {
    alignItems: 'center',
    borderRadius: 6,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  sectionTitle: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 15,
    fontWeight: '600',
  },
  sectionCount: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '500',
    marginLeft: 2,
  },
  sectionAction: {
    color: COLORS.lime,
    fontFamily: 'Poppins',
    fontSize: 12,
    fontWeight: '600',
  },
  sectionBody: { marginTop: 4 },

  /* Rows. The negative margin lets the pressed fill extend past the text
     edge, like a Notion block hover. */
  row: {
    alignItems: 'center',
    borderRadius: 10,
    flexDirection: 'row',
    marginHorizontal: -8,
    minHeight: 56,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  rowDivider: {
    borderBottomColor: COLORS.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: {
    alignItems: 'center',
    borderRadius: 8,
    height: 32,
    justifyContent: 'center',
    marginRight: 12,
    width: 32,
  },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
  },
  rowDetail: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
    marginTop: 2,
  },
  rowCount: {
    fontFamily: 'Poppins',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  rowChevron: { marginLeft: 4 },
  rowDate: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 11,
    marginLeft: 8,
  },

  /* Recent activity */
  activityRow: {
    alignItems: 'flex-start',
    borderRadius: 10,
    flexDirection: 'row',
    marginHorizontal: -8,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  activityRowDivider: {
    borderBottomColor: COLORS.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  activityAvatar: { marginRight: 16 },
  activityTop: { alignItems: 'center', flexDirection: 'row' },
  activityRole: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 2,
  },
  activityTag: { alignItems: 'flex-start', marginTop: 8 },

  /* Tag */
  tag: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontFamily: 'Poppins', fontSize: 10, fontWeight: '600' },

  /* Callout + empty text */
  firstRun: { marginTop: 28 },
  callout: {
    alignItems: 'center',
    backgroundColor: COLORS.steel,
    borderColor: COLORS.border,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    padding: 14,
  },
  calloutDetail: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  emptyText: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 13,
    lineHeight: 20,
    paddingVertical: 8,
  },

  /* Skeleton */
  skeletonStats: {
    backgroundColor: COLORS.steel,
    borderRadius: 12,
    height: 108,
    marginTop: 24,
  },
  skeletonHeading: {
    backgroundColor: COLORS.steel,
    borderRadius: 6,
    height: 16,
    marginTop: 32,
    width: 150,
  },
  skeletonRow: { alignItems: 'center', flexDirection: 'row', marginTop: 16 },
  skeletonIcon: {
    backgroundColor: COLORS.steel,
    borderRadius: 8,
    height: 32,
    marginRight: 12,
    width: 32,
  },
  skeletonLines: { flex: 1, gap: 8 },
  skeletonLine: { backgroundColor: COLORS.steel, borderRadius: 4, height: 10 },
});
