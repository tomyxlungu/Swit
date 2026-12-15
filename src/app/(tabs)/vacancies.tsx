 
import Feather, {
  type FeatherIconName,
} from '@react-native-vector-icons/feather';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Chevron,
  Collapsible,
  fadeIn,
  fadeOut,
  Pulse,
  rise,
  settle,
  Tap,
} from '@/components/motion';
import {
  EmptyState,
  FilterChips,
  Screen,
  SearchField,
  VacancyFormModal,
} from '@/components/workspace';
import { SWIT_COLORS } from '@/constants/theme';
import {
  formatRelativeDate,
  VACANCY_STATUS_LABELS,
  vacancyLimitMessage,
  type Vacancy,
  type VacancyDraft,
  type VacancyStatus,
} from '@/constants/workspace';
import { useWorkspace } from '@/context/workspace';

type Filter = 'all' | VacancyStatus;
type Tone = 'lime' | 'violet' | 'steel';

const FILTERS: Filter[] = ['all', 'open', 'draft', 'paused', 'closed'];

// Order of the status groups when the "All" filter is selected.
const STATUS_ORDER: VacancyStatus[] = ['open', 'paused', 'draft', 'closed'];

// Search only earns its space once the list gets long.
const SEARCH_THRESHOLD = 5;

const COLORS = {
  ...SWIT_COLORS,
  dangerIcon: '#ffb4ab',
  dangerBg: '#3a2024',
} as const;

const TONES: Record<Tone, { fg: string; bg: string }> = {
  lime: { fg: COLORS.lime, bg: '#303c18' },
  violet: { fg: COLORS.violet, bg: '#342a44' },
  steel: { fg: COLORS.muted, bg: COLORS.steelRaised },
};

// Each status gets its own tinted icon tile, so the list scans at a glance.
const STATUS_META: Record<
  VacancyStatus,
  { tone: Tone; icon: FeatherIconName }
> = {
  open: { tone: 'lime', icon: 'briefcase' },
  paused: { tone: 'violet', icon: 'pause-circle' },
  draft: { tone: 'steel', icon: 'edit-3' },
  closed: { tone: 'steel', icon: 'lock' },
};

const PRIMARY_ACTION: Record<
  VacancyStatus,
  { label: string; icon: FeatherIconName }
> = {
  open: { label: 'Pause', icon: 'pause' },
  paused: { label: 'Resume', icon: 'play' },
  draft: { label: 'Publish', icon: 'send' },
  closed: { label: 'Reopen', icon: 'rotate-ccw' },
};

const tap = () => void Haptics.selectionAsync();

function plural(count: number, one: string, many = `${one}s`) {
  return count === 1 ? one : many;
}

/* -------------------------------------------------------------------------- */
/* Local motion helpers (so this screen only needs the basics from motion)    */
/* -------------------------------------------------------------------------- */

/** One orchestrated entrance: the block rises in with a soft spring. */
function Reveal({ index = 0, children }: { index?: number; children: ReactNode }) {
  return <Animated.View entering={rise(index)}>{children}</Animated.View>;
}

/**
 * Number that counts up to its value (and from the old value on change).
 * Driven from JS with a safety net, so the real number always ends up shown.
 */
function CountUp({
  value,
  style,
}: {
  value: number;
  style?: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(0);
  // Where the count currently is, so a change continues from there instead
  // of restarting at zero.
  const current = useRef(0);

  useEffect(() => {
    if (reduced || current.current === value) {
      current.current = value;
      const frame = requestAnimationFrame(() => setDisplay(value));
      return () => cancelAnimationFrame(frame);
    }

    const origin = current.current;
    const start = Date.now() + 200;
    const duration = 700;
    let frame = 0;

    const tick = () => {
      const t = Math.max(0, Math.min((Date.now() - start) / duration, 1));
      const eased = 1 - Math.pow(1 - t, 3);
      current.current = Math.round(origin + (value - origin) * eased);
      setDisplay(current.current);

      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    // Safety net: whatever happens to the animation frames (a busy JS thread
    // during a screen transition, say), the real number always ends up shown.
    const settle = setTimeout(() => {
      current.current = value;
      setDisplay(value);
    }, duration + 500);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [value, reduced]);

  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={style}>
      {display}
    </Text>
  );
}

/* -------------------------------------------------------------------------- */
/* Small pieces                                                               */
/* -------------------------------------------------------------------------- */

/** Notion-style property tag: small, tinted, no border. */
function Tag({ label, tone }: { label: string; tone: Tone }) {
  return (
    <View style={[styles.tag, { backgroundColor: TONES[tone].bg }]}>
      <Text maxFontSizeMultiplier={1.2} style={[styles.tagText, { color: TONES[tone].fg }]}>
        {label}
      </Text>
    </View>
  );
}

/** Notion-style property: small icon plus muted text, no pill. */
function Property({ icon, label }: { icon: FeatherIconName; label: string }) {
  return (
    <View style={styles.property}>
      <Feather name={icon} size={12} color={COLORS.muted} />
      <Text maxFontSizeMultiplier={1.2} style={styles.propertyText}>
        {label}
      </Text>
    </View>
  );
}

/** Collapsible status group, like a Notion toggle heading. */
function Section({
  title,
  count,
  defaultOpen = true,
  forceOpen = false,
  children,
}: {
  title: string;
  count: number;
  defaultOpen?: boolean;
  /** Keeps the group open while searching so matches are never hidden. */
  forceOpen?: boolean;
  children: ReactNode;
}) {
  const [userOpen, setUserOpen] = useState(defaultOpen);
  const open = forceOpen || userOpen;

  return (
    <View style={styles.section}>
      <Tap
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}, ${count} ${plural(count, 'vacancy', 'vacancies')}, ${
          open ? 'collapse' : 'expand'
        }`}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={() => {
          tap();
          setUserOpen((value) => !value);
        }}
        pressScale={0.96}
        highlightRadius={6}
        wrapperStyle={styles.sectionToggleWrap}
        style={styles.sectionToggle}>
        <Chevron open={open} color={COLORS.muted} />
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </Text>
        <Text style={styles.sectionCount}>{count}</Text>
      </Tap>

      {/* The outer negative margin and inner padding let the row hover fill
          extend past the text without being clipped by the collapse. */}
      <View style={styles.bleedOuter}>
        <Collapsible open={open}>
          <View style={styles.bleedInner}>{children}</View>
        </Collapsible>
      </View>
    </View>
  );
}

function Stat({
  label,
  value,
  accent = COLORS.mist,
  isFirst,
}: {
  label: string;
  value: number;
  accent?: string;
  isFirst?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${value} ${label}`}
      style={[styles.stat, !isFirst && styles.statDivider]}>
      <Text numberOfLines={1} style={styles.statLabel}>
        {label}
      </Text>
      <CountUp value={value} style={[styles.statValue, { color: accent }]} />
    </View>
  );
}

type Segment = {
  key: string;
  label: string;
  count: number;
  tone: Tone;
  opacity: number;
};

/** Segmented bar that grows from the left once data is ready. */
function StatusBar({ segments }: { segments: Segment[] }) {
  const progress = useSharedValue(0);
  const visible = segments.filter((segment) => segment.count > 0);
  const hasData = visible.length > 0;

  useEffect(() => {
    if (!hasData) return;
    progress.value = withDelay(
      300,
      withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) }),
    );
  }, [hasData, progress]);

  // Percent widths resolve on the UI thread, so no onLayout measuring.
  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  if (!hasData) return null;

  return (
    <View
      accessible
      accessibilityLabel={`Vacancies: ${visible
        .map((segment) => `${segment.count} ${segment.label}`)
        .join(', ')}`}
      style={styles.statusBlock}>
      <View style={styles.statusBar}>
        <Animated.View style={[styles.statusFill, fillStyle]}>
          {visible.map((segment) => (
            <View
              key={segment.key}
              style={{
                backgroundColor: TONES[segment.tone].fg,
                flex: segment.count,
                opacity: segment.opacity,
              }}
            />
          ))}
        </Animated.View>
      </View>
      <View style={styles.legend}>
        {visible.map((segment) => (
          <View key={segment.key} style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                {
                  backgroundColor: TONES[segment.tone].fg,
                  opacity: segment.opacity,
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

/* -------------------------------------------------------------------------- */
/* Vacancy row                                                                */
/* -------------------------------------------------------------------------- */

type VacancyRowProps = {
  vacancy: Vacancy;
  index: number;
  isLast: boolean;
  total: number;
  fresh: number;
  pendingAction: 'archive' | 'delete' | null;
  onOpen: () => void;
  onMore: () => void;
};

function VacancyRow({
  vacancy,
  index,
  isLast,
  total,
  fresh,
  pendingAction,
  onOpen,
  onMore,
}: VacancyRowProps) {
  const busy = pendingAction !== null;
  const meta = STATUS_META[vacancy.status];
  const tone = TONES[meta.tone];
  const applicantLabel = `${total} ${plural(total, 'applicant')}`;

  return (
    // Rows spring in with a short stagger (the same animation plays for rows
    // that appear when filters change). Layout and exit animations let the
    // list close ranks instead of jumping.
    <Animated.View
      entering={rise(index)}
      exiting={fadeOut(140)}
      layout={settle}>
      <Tap
        onPress={onOpen}
        onLongPress={onMore}
        delayLongPress={450}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        accessibilityLabel={`${vacancy.title}, ${
          VACANCY_STATUS_LABELS[vacancy.status]
        }, ${applicantLabel}${fresh > 0 ? `, ${fresh} new` : ''}. Open workspace`}
        accessibilityHint="Long press for more actions"
        style={[styles.row, !isLast && styles.rowDivider]}>
        <View
          style={[
            styles.rowContent,
            vacancy.status === 'closed' && styles.dimmed,
          ]}>
          <View style={[styles.rowIcon, { backgroundColor: tone.bg }]}>
            <Feather name={meta.icon} size={16} color={tone.fg} />
          </View>

          <View style={styles.rowText}>
            <Text
              numberOfLines={2}
              maxFontSizeMultiplier={1.2}
              style={styles.rowTitle}>
              {vacancy.title}
            </Text>
            <Text numberOfLines={1} style={styles.rowDetail}>
              {vacancy.department}, {vacancy.location}
            </Text>

            {busy ? (
              <Animated.View
                entering={fadeIn(160)}
                accessibilityLiveRegion="polite"
                accessibilityLabel={`${
                  pendingAction === 'archive' ? 'Archiving' : 'Deleting'
                } ${vacancy.title}`}
                style={styles.busy}>
                <ActivityIndicator size="small" color={COLORS.lime} />
                <Text style={styles.propertyText}>
                  {pendingAction === 'archive' ? 'Archiving…' : 'Deleting…'}
                </Text>
              </Animated.View>
            ) : (
              <View style={styles.meta}>
                <Property icon="users" label={applicantLabel} />
                {fresh > 0 ? <Tag label={`${fresh} new`} tone="lime" /> : null}
                <Property
                  icon="clock"
                  label={`Created ${formatRelativeDate(vacancy.createdAt)}`}
                />
              </View>
            )}
          </View>
        </View>

        {busy ? null : (
          <Tap
            onPress={onMore}
            hitSlop={4}
            pressScale={0.9}
            accessibilityRole="button"
            accessibilityLabel={`More actions for ${vacancy.title}`}
            wrapperStyle={styles.moreWrap}
            style={styles.moreButton}>
            <Feather name="more-horizontal" size={18} color={COLORS.muted} />
          </Tap>
        )}
      </Tap>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Action sheet                                                               */
/* -------------------------------------------------------------------------- */

type SheetAction = {
  key: string;
  label: string;
  icon: FeatherIconName;
  tone?: 'default' | 'danger';
  onPress: () => void;
};

/**
 * Bottom sheet that replaces the old system alert menu, which could only hold
 * three buttons on Android. It springs up from the bottom, the backdrop fades,
 * and it stays mounted until the exit animation finishes.
 */
function ActionSheet({
  visible,
  title,
  subtitle,
  actions,
  onClose,
}: {
  visible: boolean;
  title: string;
  subtitle: string;
  actions: SheetAction[];
  onClose: () => void;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [rendered, setRendered] = useState(visible);
  const progress = useSharedValue(visible ? 1 : 0);

  // Mount as soon as it should show. Adjusting state during render (rather
  // than in an effect) avoids a cascading re-render.
  if (visible && !rendered) {
    setRendered(true);
  }

  useEffect(() => {
    if (visible) {
      progress.value = withSpring(1, {
        damping: 24,
        stiffness: 260,
        overshootClamping: true,
      });
    } else {
      progress.value = withTiming(0, { duration: 180 }, (finished) => {
        if (finished) runOnJS(setRendered)(false);
      });
    }
  }, [visible, progress]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * height }],
  }));

  if (!rendered) return null;

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            style={StyleSheet.absoluteFill}
            onPress={onClose}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 12) + 4 },
            sheetStyle,
          ]}>
          <View style={styles.grabber} />

          <View style={styles.sheetHeader}>
            <Text numberOfLines={1} style={styles.sheetTitle}>
              {title}
            </Text>
            <Text numberOfLines={1} style={styles.rowDetail}>
              {subtitle}
            </Text>
          </View>

          {actions.map((action, index) => {
            const danger = action.tone === 'danger';
            // One line before the first destructive action sets it apart.
            const startsDangerGroup =
              danger && actions[index - 1]?.tone !== 'danger';

            return (
              <View key={action.key}>
                {startsDangerGroup ? <View style={styles.sheetDivider} /> : null}
                <Tap
                  onPress={action.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  style={styles.sheetRow}>
                <View
                  style={[
                    styles.rowIcon,
                    {
                      backgroundColor: danger
                        ? COLORS.dangerBg
                        : COLORS.steelRaised,
                    },
                  ]}>
                  <Feather
                    name={action.icon}
                    size={16}
                    color={danger ? COLORS.dangerIcon : COLORS.mist}
                  />
                </View>
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={[
                    styles.sheetLabel,
                    danger && { color: COLORS.dangerIcon },
                  ]}>
                  {action.label}
                </Text>
                </Tap>
              </View>
            );
          })}
        </Animated.View>
      </View>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Loading + empty states                                                     */
/* -------------------------------------------------------------------------- */

function LoadingState() {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading vacancies">
      <Pulse>
        <View style={styles.skeletonStats} />
        <View style={styles.skeletonHeading} />
        {[0, 1, 2, 3].map((key) => (
          <View key={key} style={styles.skeletonRow}>
            <View style={styles.skeletonIcon} />
            <View style={styles.skeletonLines}>
              <View style={[styles.skeletonLine, { width: '60%' }]} />
              <View style={[styles.skeletonLine, { width: '40%' }]} />
              <View style={[styles.skeletonLine, { width: '75%' }]} />
            </View>
          </View>
        ))}
      </Pulse>
    </View>
  );
}

/** Notion callout shown when the workspace has no vacancies yet. */
function FirstVacancyCallout({ onPress }: { onPress: () => void }) {
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel="Create your first vacancy"
      onPress={onPress}
      highlightRadius={12}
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
/* Screen                                                                     */
/* -------------------------------------------------------------------------- */

export default function VacanciesScreen() {
  const {
    vacancies,
    applicants,
    plan,
    canCreateVacancy,
    isLoading,
    createVacancy,
    updateVacancy,
    setVacancyStatus,
    archiveVacancy,
    deleteVacancy,
  } = useWorkspace();
  const params = useLocalSearchParams<{ create?: string }>();

  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<Vacancy | null>(null);
  const [pendingVacancyAction, setPendingVacancyAction] = useState<{
    id: string;
    action: 'archive' | 'delete';
  } | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Deep links can use ?create=1 to open the vacancy form directly.
  const createRequested = params.create === '1' && canCreateVacancy;
  const isFormVisible = formVisible || createRequested;

  // One pass each, instead of five filters plus one applicant scan per row.
  const counts = useMemo(() => {
    const next: Record<Filter, number> = {
      all: vacancies.length,
      open: 0,
      draft: 0,
      paused: 0,
      closed: 0,
    };

    for (const vacancy of vacancies) {
      next[vacancy.status] += 1;
    }

    return next;
  }, [vacancies]);

  const applicantStats = useMemo(() => {
    const map = new Map<string, { total: number; fresh: number }>();

    for (const applicant of applicants) {
      const entry = map.get(applicant.vacancyId) ?? { total: 0, fresh: 0 };
      entry.total += 1;
      if (applicant.stage === 'new') entry.fresh += 1;
      map.set(applicant.vacancyId, entry);
    }

    return map;
  }, [applicants]);

  const freshTotal = useMemo(() => {
    let total = 0;
    for (const entry of applicantStats.values()) total += entry.fresh;
    return total;
  }, [applicantStats]);

  const normalizedQuery = query.trim().toLowerCase();

  const visibleVacancies = useMemo(
    () =>
      vacancies.filter((vacancy) => {
        if (filter !== 'all' && vacancy.status !== filter) return false;
        if (!normalizedQuery) return true;

        return [vacancy.title, vacancy.department, vacancy.location]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery);
      }),
    [vacancies, filter, normalizedQuery],
  );

  // "All" groups by status (closed starts collapsed); a specific filter is flat.
  const groups = useMemo(
    () =>
      STATUS_ORDER.map((status) => ({
        status,
        items: visibleVacancies.filter((vacancy) => vacancy.status === status),
      })).filter((group) => group.items.length > 0),
    [visibleVacancies],
  );

  // Position of each row in reading order, for the staggered entrance.
  const indexById = useMemo(() => {
    const ordered =
      filter === 'all' ? groups.flatMap((group) => group.items) : visibleVacancies;
    return new Map(ordered.map((vacancy, index) => [vacancy.id, index]));
  }, [filter, groups, visibleVacancies]);

  const summary = useMemo(() => {
    if (isLoading) return ' ';
    if (vacancies.length === 0) {
      return 'Create a vacancy and share its link to start receiving applications.';
    }

    const parts = [`${counts.open} open`];
    if (counts.paused > 0) parts.push(`${counts.paused} paused`);
    if (counts.draft > 0) {
      parts.push(`${counts.draft} ${plural(counts.draft, 'draft')}`);
    }

    const base = parts.join(', ');
    return freshTotal > 0
      ? `${base}. ${freshTotal} new ${plural(freshTotal, 'applicant')} waiting.`
      : `${base}.`;
  }, [isLoading, vacancies.length, counts, freshTotal]);

  const canSaveDraft =
    plan.draftLimit === undefined || counts.draft < plan.draftLimit;

  const options = FILTERS.map((key) => ({
    key,
    label: key === 'all' ? 'All' : VACANCY_STATUS_LABELS[key],
    count: counts[key],
  }));

  const showLimitAlert = () => {
    Alert.alert('Active vacancy limit reached', vacancyLimitMessage(plan), [
      { text: 'Not now', style: 'cancel' },
      { text: 'View plans', onPress: () => router.push('/plans') },
    ]);
  };

  const openCreate = () => {
    // A new vacancy goes live straight away when the plan allows it, so the
    // draft limit only matters once the active limit has been reached.
    if (!canCreateVacancy && !canSaveDraft) {
      const draftLimit = plan.draftLimit ?? 1;

      Alert.alert(
        'Draft limit reached',
        `Your ${plan.name} plan includes ${draftLimit} draft ${
          draftLimit === 1 ? 'vacancy' : 'vacancies'
        }. Choose a campaign to publish it or add more.`,
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'View plans', onPress: () => router.push('/plans') },
        ],
      );
      return;
    }

    setEditing(null);
    setFormVisible(true);
  };

  const openEdit = (vacancy: Vacancy) => {
    setEditing(vacancy);
    setFormVisible(true);
  };

  const closeForm = () => {
    setFormVisible(false);
    setEditing(null);

    if (createRequested) {
      router.setParams({ create: '' });
    }
  };

  const handleSubmit = (draft: VacancyDraft) => {
    if (editing) {
      updateVacancy(editing.id, draft);
      return;
    }

    createVacancy(draft, canCreateVacancy);
  };

  const toggleStatus = (vacancy: Vacancy) => {
    tap();

    if (vacancy.status === 'open') {
      setVacancyStatus(vacancy.id, 'paused');
      return;
    }

    // Draft, paused or closed: going live counts against the plan limit.
    if (!canCreateVacancy) {
      showLimitAlert();
      return;
    }

    setVacancyStatus(vacancy.id, 'open');
  };

  const requestClose = (vacancy: Vacancy) => {
    Alert.alert(
      `Close "${vacancy.title}"?`,
      'It will stop accepting applications. Existing applicants and their records will remain available.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close vacancy',
          style: 'destructive',
          onPress: () => setVacancyStatus(vacancy.id, 'closed'),
        },
      ],
    );
  };

  const runVacancyAction = async (
    vacancy: Vacancy,
    action: 'archive' | 'delete',
  ) => {
    if (pendingVacancyAction) return;

    setPendingVacancyAction({ id: vacancy.id, action });
    try {
      if (action === 'archive') {
        await archiveVacancy(vacancy.id);
      } else {
        await deleteVacancy(vacancy.id);
      }
    } catch (error) {
      Alert.alert(
        action === 'archive'
          ? 'Could not archive vacancy'
          : 'Could not delete vacancy',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setPendingVacancyAction(null);
    }
  };

  const confirmDelete = (vacancy: Vacancy) => {
    Alert.alert(
      `Delete "${vacancy.title}"?`,
      'This permanently removes the vacancy, all of its applications and applicant history, and uploaded files associated with it. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete permanently',
          style: 'destructive',
          onPress: () => void runVacancyAction(vacancy, 'delete'),
        },
      ],
    );
  };

  const clearFilters = () => {
    setFilter('all');
    setQuery('');
  };

  /* Action sheet ----------------------------------------------------------- */
  const menuVacancy = menuId
    ? vacancies.find((vacancy) => vacancy.id === menuId)
    : undefined;

  const openMenu = (vacancy: Vacancy) => {
    tap();
    setMenuId(vacancy.id);
    setMenuOpen(true);
  };

  // Alerts opened while the sheet is still animating away can be dropped on
  // iOS, so actions run once the sheet has gone.
  const closeMenuThen = (action?: () => void) => {
    setMenuOpen(false);
    if (action) setTimeout(action, 260);
  };

  const menuActions: SheetAction[] = menuVacancy
    ? [
        {
          key: 'primary',
          label: `${PRIMARY_ACTION[menuVacancy.status].label} vacancy`,
          icon: PRIMARY_ACTION[menuVacancy.status].icon,
          onPress: () => closeMenuThen(() => toggleStatus(menuVacancy)),
        },
        {
          key: 'edit',
          label: 'Edit details',
          icon: 'edit-2',
          onPress: () => closeMenuThen(() => openEdit(menuVacancy)),
        },
        {
          key: 'archive',
          label: 'Archive vacancy',
          icon: 'archive',
          onPress: () =>
            closeMenuThen(() => void runVacancyAction(menuVacancy, 'archive')),
        },
        ...(menuVacancy.status === 'open' || menuVacancy.status === 'paused'
          ? [
              {
                key: 'close',
                label: 'Close vacancy',
                icon: 'x-circle' as FeatherIconName,
                tone: 'danger' as const,
                onPress: () => closeMenuThen(() => requestClose(menuVacancy)),
              },
            ]
          : []),
        {
          key: 'delete',
          label: 'Delete permanently',
          icon: 'trash-2',
          tone: 'danger',
          onPress: () => closeMenuThen(() => confirmDelete(menuVacancy)),
        },
      ]
    : [];

  const hasNoVacancies = vacancies.length === 0;

  const renderRow = (vacancy: Vacancy, isLast: boolean) => {
    const stats = applicantStats.get(vacancy.id);

    return (
      <VacancyRow
        key={vacancy.id}
        vacancy={vacancy}
        index={indexById.get(vacancy.id) ?? 0}
        isLast={isLast}
        total={stats?.total ?? 0}
        fresh={stats?.fresh ?? 0}
        pendingAction={
          pendingVacancyAction?.id === vacancy.id
            ? pendingVacancyAction.action
            : null
        }
        onOpen={() =>
          router.push({
            pathname: '/vacancy/[id]',
            params: { id: vacancy.id },
          })
        }
        onMore={() => openMenu(vacancy)}
      />
    );
  };

  return (
    <Screen>
      {/* Header ----------------------------------------------------------- */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.2}
            style={styles.title}>
            Vacancies
          </Text>
          {/* Re-keyed so a changed summary fades in instead of snapping. */}
          <Animated.View key={summary} entering={fadeIn(260)}>
            <Text style={styles.summary}>{summary}</Text>
          </Animated.View>
        </View>

        <Tap
          onPress={openCreate}
          hitSlop={4}
          pressScale={0.95}
          highlight={false}
          accessibilityRole="button"
          accessibilityLabel="Create a vacancy"
          className="h-11 flex-row items-center gap-1.5 rounded-xl bg-electric px-4">
          <Feather name="plus" size={16} color="#ffffff" />
          <Text maxFontSizeMultiplier={1.2} style={styles.newLabel}>
            New
          </Text>
        </Tap>
      </View>

      {isLoading ? (
        <LoadingState />
      ) : hasNoVacancies ? (
        <Reveal index={0}>
          <View style={styles.firstRun}>
            <FirstVacancyCallout onPress={openCreate} />
          </View>
        </Reveal>
      ) : (
        <>
          {/* Snapshot ------------------------------------------------------ */}
          <Reveal index={0}>
            <View style={styles.snapshot}>
              <View style={styles.statsRow}>
                <Stat isFirst label="Open roles" value={counts.open} />
                <Stat label="Applicants" value={applicants.length} />
                <Stat
                  label="To review"
                  value={freshTotal}
                  accent={freshTotal > 0 ? COLORS.lime : COLORS.mist}
                />
              </View>
              <StatusBar
                segments={[
                  {
                    key: 'open',
                    label: 'open',
                    count: counts.open,
                    tone: 'lime',
                    opacity: 1,
                  },
                  {
                    key: 'paused',
                    label: 'paused',
                    count: counts.paused,
                    tone: 'violet',
                    opacity: 1,
                  },
                  {
                    key: 'draft',
                    label: plural(counts.draft, 'draft'),
                    count: counts.draft,
                    tone: 'steel',
                    opacity: 0.6,
                  },
                  {
                    key: 'closed',
                    label: 'closed',
                    count: counts.closed,
                    tone: 'steel',
                    opacity: 0.3,
                  },
                ]}
              />
            </View>
          </Reveal>

          {/* Filters + search ---------------------------------------------- */}
          <View style={styles.filters}>
            <FilterChips
              options={options}
              value={filter}
              onChange={(key) => {
                tap();
                setFilter(key as Filter);
              }}
            />
          </View>

          {vacancies.length >= SEARCH_THRESHOLD ? (
            <View style={styles.search}>
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder="Search by title, team or location"
              />
            </View>
          ) : null}

          {/* List ---------------------------------------------------------- */}
          {visibleVacancies.length > 0 ? (
            filter === 'all' ? (
              groups.map((group) => (
                <Section
                  key={group.status}
                  title={VACANCY_STATUS_LABELS[group.status]}
                  count={group.items.length}
                  defaultOpen={group.status !== 'closed'}
                  forceOpen={normalizedQuery.length > 0}>
                  {group.items.map((vacancy, index) =>
                    renderRow(vacancy, index === group.items.length - 1),
                  )}
                </Section>
              ))
            ) : (
              <View style={styles.flatList}>
                {visibleVacancies.map((vacancy, index) =>
                  renderRow(vacancy, index === visibleVacancies.length - 1),
                )}
              </View>
            )
          ) : (
            <View style={styles.flatList}>
              <EmptyState
                icon="briefcase"
                title={
                  normalizedQuery
                    ? 'No matching vacancies'
                    : `No ${VACANCY_STATUS_LABELS[
                        filter as VacancyStatus
                      ].toLowerCase()} vacancies`
                }
                description="Try another filter or search, or create a new role to get started."
                actionLabel="clear filters"
                onAction={clearFilters}
              />
            </View>
          )}
        </>
      )}

      <ActionSheet
        visible={menuOpen && menuVacancy !== undefined}
        title={menuVacancy?.title ?? ''}
        subtitle={
          menuVacancy
            ? `${menuVacancy.department}, ${menuVacancy.location}`
            : ''
        }
        actions={menuActions}
        onClose={() => setMenuOpen(false)}
      />

      {isFormVisible ? (
        <VacancyFormModal
          initial={editing}
          willPublish={canCreateVacancy}
          onClose={closeForm}
          onSubmit={handleSubmit}
        />
      ) : null}
    </Screen>
  );
}

/* -------------------------------------------------------------------------- */
/* Styles (4pt spacing grid)                                                  */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  /* Header */
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerText: { flex: 1, minWidth: 0, paddingRight: 12 },
  title: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 40,
  },
  summary: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 4,
  },
  newLabel: {
    color: '#ffffff',
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
  },

  /* Snapshot: the same card as the Home screen. */
  snapshot: {
    borderColor: COLORS.outline,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 24,
    overflow: 'hidden',
  },
  statsRow: { flexDirection: 'row' },
  stat: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 12,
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
  statDivider: {
    borderLeftColor: COLORS.outline,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  statusBlock: {
    borderTopColor: COLORS.outline,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  statusBar: { borderRadius: 3, height: 6, overflow: 'hidden' },
  statusFill: { flexDirection: 'row', gap: 2, height: 6 },
  legend: {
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

  /* Filters */
  filters: { marginTop: 20 },
  search: { marginTop: 12 },

  /* Sections */
  section: { marginTop: 24 },
  sectionToggleWrap: { alignSelf: 'flex-start', marginLeft: -4 },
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
  bleedOuter: { marginHorizontal: -8 },
  bleedInner: { paddingHorizontal: 8, paddingTop: 4 },
  flatList: { marginTop: 20 },

  /* Rows. The negative margin lets the press fill extend past the text
     edge, like a Notion block hover (Collapsible's bleed leaves room). */
  row: {
    alignItems: 'flex-start',
    borderRadius: 10,
    flexDirection: 'row',
    marginHorizontal: -8,
    minHeight: 64,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  rowDivider: {
    borderBottomColor: COLORS.outline,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowContent: { alignItems: 'flex-start', flex: 1, flexDirection: 'row' },
  dimmed: { opacity: 0.6 },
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
    lineHeight: 19,
  },
  rowDetail: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
    marginTop: 2,
  },
  meta: {
    alignItems: 'center',
    columnGap: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    rowGap: 6,
  },
  busy: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  property: { alignItems: 'center', flexDirection: 'row', gap: 5 },
  propertyText: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 11,
    fontWeight: '500',
  },
  moreWrap: { marginLeft: 4 },
  moreButton: {
    alignItems: 'center',
    borderRadius: 10,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },

  /* Tag */
  tag: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontFamily: 'Poppins', fontSize: 10, fontWeight: '600' },

  /* Callout */
  firstRun: { marginTop: 28 },
  callout: {
    alignItems: 'center',
    backgroundColor: COLORS.steel,
    borderRadius: 12,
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

  /* Action sheet */
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  sheet: {
    alignSelf: 'center',
    backgroundColor: COLORS.steel,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxWidth: 460,
    paddingHorizontal: 12,
    paddingTop: 8,
    width: '100%',
  },
  grabber: {
    alignSelf: 'center',
    backgroundColor: COLORS.steelRaised,
    borderRadius: 2,
    height: 4,
    marginBottom: 12,
    width: 36,
  },
  sheetHeader: {
    borderBottomColor: COLORS.outline,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 4,
    paddingBottom: 12,
    paddingHorizontal: 8,
  },
  sheetDivider: {
    backgroundColor: COLORS.outline,
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 8,
    marginVertical: 4,
  },
  sheetTitle: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 15,
    fontWeight: '600',
  },
  sheetRow: {
    alignItems: 'center',
    borderRadius: 10,
    flexDirection: 'row',
    minHeight: 52,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  sheetLabel: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 14,
    fontWeight: '600',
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
    width: 120,
  },
  skeletonRow: { alignItems: 'flex-start', flexDirection: 'row', marginTop: 20 },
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
