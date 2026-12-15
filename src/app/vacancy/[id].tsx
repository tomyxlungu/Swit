import Feather, { type FeatherIconName } from '@react-native-vector-icons/feather';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Share,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import {
  Chevron,
  Collapsible,
  fadeIn,
  Pulse,
  rise,
  Tap,
} from '@/components/motion';
import { VacancyApplicants } from '@/components/vacancy/vacancy-applicants';
import { ApplicationFormBuilder } from '@/components/vacancy/vacancy-form-builder';
import { Screen } from '@/components/workspace';
import { SWIT_COLORS } from '@/constants/theme';
import {
  formatRelativeDate,
  VACANCY_STATUS_LABELS,
  vacancyLimitMessage,
  type VacancyStatus,
} from '@/constants/workspace';
import { useWorkspace } from '@/context/workspace';
import { getVacancyPipeline, type VacancyPipeline } from '@/db';

/* eslint-disable react-hooks/immutability -- Reanimated shared values are animation state. */

type WorkspaceSection = 'applicants' | 'form' | 'share' | 'settings';
type Tone = 'lime' | 'violet' | 'steel';

const COLORS = {
  ...SWIT_COLORS,
  dangerBg: '#3a2024',
  dangerIcon: '#ffb4ab',
} as const;

const TONES: Record<Tone, { fg: string; bg: string }> = {
  lime: { fg: COLORS.lime, bg: '#303c18' },
  violet: { fg: COLORS.violet, bg: '#342a44' },
  steel: { fg: COLORS.muted, bg: COLORS.steelRaised },
};

const STATUS_TONE: Record<VacancyStatus, Tone> = {
  open: 'lime',
  paused: 'violet',
  draft: 'steel',
  closed: 'steel',
};

const PRIMARY_ACTION: Record<
  VacancyStatus,
  { label: string; icon: FeatherIconName }
> = {
  open: { label: 'Pause vacancy', icon: 'pause' },
  paused: { label: 'Resume vacancy', icon: 'play' },
  draft: { label: 'Publish vacancy', icon: 'send' },
  closed: { label: 'Reopen vacancy', icon: 'rotate-ccw' },
};

const SECTION_DETAILS: Record<
  WorkspaceSection,
  { title: string; icon: FeatherIconName }
> = {
  applicants: { title: 'Applicants', icon: 'users' },
  form: { title: 'Application form', icon: 'file-text' },
  share: { title: 'Application link', icon: 'share-2' },
  settings: { title: 'Settings', icon: 'settings' },
};

function plural(count: number, one: string, many = `${one}s`) {
  return count === 1 ? one : many;
}

function stageLabel(stage: string) {
  const label = stage.replace(/[_-]+/g, ' ').trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function stageTone(stage: string): Tone {
  if (stage === 'new') return 'lime';
  if (stage === 'shortlisted') return 'violet';
  return 'steel';
}

function hapticSelect() {
  void Haptics.selectionAsync();
}

function hapticWarn() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}

function goBackSafely() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/(tabs)/vacancies');
  }
}

function useVacancyPipeline(vacancyId?: string) {
  const [state, setState] = useState<{
    key: string;
    pipeline: VacancyPipeline | null;
    failed: boolean;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${vacancyId ?? ''}:${reloadKey}`;

  useEffect(() => {
    if (!vacancyId) return;

    let cancelled = false;

    getVacancyPipeline(vacancyId)
      .then((pipeline) => {
        if (!cancelled) {
          setState({ key: requestKey, pipeline, failed: false });
        }
      })
      .catch((error) => {
        console.error('Could not load vacancy pipeline:', error);
        if (!cancelled) {
          setState({ key: requestKey, pipeline: null, failed: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, vacancyId]);

  const current = state?.key === requestKey;

  return {
    pipeline: current ? state.pipeline : null,
    loading: Boolean(vacancyId) && !current,
    failed: current ? state.failed : false,
    retry: () => setReloadKey((key) => key + 1),
  };
}

/* -------------------------------------------------------------------------- */
/* Local motion helpers                                                       */
/* -------------------------------------------------------------------------- */

function Reveal({ index, children }: { index: number; children: ReactNode }) {
  return <Animated.View entering={rise(Math.min(index, 8))}>{children}</Animated.View>;
}

function CountUp({
  value,
  style,
}: {
  value: number;
  style?: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(0);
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
    const safetyNet = setTimeout(() => {
      current.current = value;
      setDisplay(value);
    }, duration + 500);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(safetyNet);
    };
  }, [reduced, value]);

  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={style}>
      {display}
    </Text>
  );
}

/* -------------------------------------------------------------------------- */
/* Building blocks                                                            */
/* -------------------------------------------------------------------------- */

function Tag({ label, tone }: { label: string; tone: Tone }) {
  return (
    <View style={[styles.tag, { backgroundColor: TONES[tone].bg }]}>
      <Text
        maxFontSizeMultiplier={1.2}
        style={[styles.tagText, { color: TONES[tone].fg }]}>
        {label}
      </Text>
    </View>
  );
}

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

function Section({
  section,
  count,
  open,
  onToggle,
  children,
  keepMounted = false,
}: {
  section: WorkspaceSection;
  count?: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  keepMounted?: boolean;
}) {
  const detail = SECTION_DETAILS[section];
  const renderBody = open || keepMounted;

  return (
    <View style={styles.section}>
      <Tap
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${detail.title}${count !== undefined ? `, ${count}` : ''}, ${
          open ? 'collapse' : 'expand'
        }`}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={() => {
          hapticSelect();
          onToggle();
        }}
        pressScale={0.96}
        highlightRadius={6}
        wrapperStyle={styles.sectionToggleWrap}
        style={styles.sectionToggle}>
        <Chevron open={open} color={COLORS.muted} />
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.2}
          style={styles.sectionTitle}>
          {detail.title}
        </Text>
        {count !== undefined ? (
          <Text style={styles.sectionCount}>{count}</Text>
        ) : null}
      </Tap>

      {/* The outer negative margin plus the inner padding keep content aligned
          with the page edge while letting row hover fills extend past it
          without being clipped by the collapse. */}
      <View style={styles.bleedOuter}>
        <Collapsible open={renderBody}>
          <View style={styles.bleedInner}>
            <View
              style={!open ? styles.hidden : undefined}
              pointerEvents={open ? 'auto' : 'none'}
              accessibilityElementsHidden={!open}
              importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
              {children}
            </View>
          </View>
        </Collapsible>
      </View>
    </View>
  );
}

function Stat({ label, value, isFirst = false }: {
  label: string;
  value: number;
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
      <CountUp value={value} style={styles.statValue} />
    </View>
  );
}

type PipelineSegment = {
  key: string;
  label: string;
  count: number;
  tone: Tone;
};

function PipelineBar({ segments }: { segments: PipelineSegment[] }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const visible = segments.filter((segment) => segment.count > 0);
  const signature = visible.map(({ key, count }) => `${key}:${count}`).join(',');

  useEffect(() => {
    progress.value = reduced
      ? 1
      : withDelay(
          300,
          withTiming(1, {
            duration: 700,
            easing: Easing.out(Easing.cubic),
          }),
        );
  }, [progress, reduced, signature]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  if (!visible.length) return null;

  // Stages that share the muted tone would be indistinguishable, so each one
  // gets a progressively lighter shade.
  let mutedRank = 0;
  const shaded = visible.map((segment) => {
    if (segment.tone !== 'steel') return { ...segment, opacity: 1 };

    const opacity = Math.max(0.25, 0.75 - mutedRank * 0.15);
    mutedRank += 1;
    return { ...segment, opacity };
  });

  return (
    <View
      accessible
      accessibilityLabel={`Applicants by stage: ${visible
        .map((segment) => `${segment.count} ${segment.label}`)
        .join(', ')}`}
      style={styles.pipeline}>
      <View style={styles.pipelineBar}>
        <Animated.View style={[styles.pipelineFill, fillStyle]}>
          {shaded.map((segment) => (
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
      <View style={styles.pipelineLegend}>
        {shaded.map((segment) => (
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

function ActionButton({
  label,
  icon,
  onPress,
  tone = 'primary',
}: {
  label: string;
  icon: FeatherIconName;
  onPress: () => void;
  tone?: 'primary' | 'secondary' | 'danger';
}) {
  const danger = tone === 'danger';
  const primary = tone === 'primary';
  const backgroundColor = danger
    ? COLORS.dangerBg
    : primary
      ? COLORS.electric
      : COLORS.steelRaised;

  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={2}
      pressScale={0.98}
      highlight={false}
      style={[styles.actionButton, { backgroundColor }]}
      wrapperStyle={styles.actionButtonWrap}>
      <Feather
        name={icon}
        size={16}
        color={danger ? COLORS.dangerIcon : primary ? '#ffffff' : COLORS.mist}
      />
      <Text
        maxFontSizeMultiplier={1.2}
        style={[
          styles.actionLabel,
          danger && styles.dangerLabel,
          !primary && !danger && styles.secondaryLabel,
        ]}>
        {label}
      </Text>
    </Tap>
  );
}

function PipelineSkeleton() {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading applicants"
      accessibilityLiveRegion="polite">
      <Pulse>
        {[0, 1, 2].map((key) => (
          <View key={key} style={styles.skeletonRow}>
            <View style={styles.skeletonAvatar} />
            <View style={styles.skeletonLines}>
              <View style={[styles.skeletonLine, styles.skeletonLineLong]} />
              <View style={[styles.skeletonLine, styles.skeletonLineShort]} />
              <View style={styles.skeletonTag} />
            </View>
          </View>
        ))}
      </Pulse>
      <View style={styles.loadingLabel}>
        <ActivityIndicator size="small" color={COLORS.lime} />
        <Text style={styles.loadingText}>Loading applicants…</Text>
      </View>
    </View>
  );
}

function PipelineError({ onRetry }: { onRetry: () => void }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={styles.callout}>
      <View style={[styles.rowIcon, { backgroundColor: COLORS.dangerBg }]}>
        <Feather name="wifi-off" size={16} color={COLORS.dangerIcon} />
      </View>
      <View style={styles.calloutCopy}>
        <Text style={styles.rowTitle}>Couldn’t load applicants</Text>
        <Text style={styles.calloutDetail}>
          Check your connection and try again.
        </Text>
        <Tap
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Try loading applicants again"
          wrapperStyle={styles.retryWrap}
          style={styles.retryButton}>
          <Text style={styles.retryLabel}>Try again</Text>
        </Tap>
      </View>
    </View>
  );
}

function BackButton() {
  return (
    <Tap
      onPress={goBackSafely}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel="Back to vacancies"
      pressScale={0.94}
      wrapperStyle={styles.backWrap}
      style={styles.backButton}>
      <Feather name="arrow-left" size={19} color={COLORS.mist} />
    </Tap>
  );
}

/* -------------------------------------------------------------------------- */
/* Screen                                                                     */
/* -------------------------------------------------------------------------- */

export default function VacancyWorkspaceScreen() {
  const params = useLocalSearchParams<{
    id: string | string[];
    applicationId?: string | string[];
  }>();
  const vacancyId = Array.isArray(params.id) ? params.id[0] : params.id;
  const applicationId = Array.isArray(params.applicationId)
    ? params.applicationId[0]
    : params.applicationId;

  const { vacancies, applicants, plan, canCreateVacancy, setVacancyStatus } =
    useWorkspace();
  const [openSections, setOpenSections] = useState<
    Record<WorkspaceSection, boolean>
  >({
    applicants: true,
    form: false,
    share: false,
    settings: false,
  });
  const [formVisited, setFormVisited] = useState(false);
  const { pipeline, loading, failed, retry } = useVacancyPipeline(vacancyId);
  const vacancy = vacancies.find((item) => item.id === vacancyId);

  const { total, newCount, shortlistedCount, stageSegments } = useMemo(() => {
    let total = 0;
    let newCount = 0;
    let shortlistedCount = 0;
    const stageCounts = new Map<
      string,
      { label: string; count: number; tone: Tone }
    >();

    for (const applicant of applicants) {
      if (applicant.vacancyId !== vacancyId) continue;

      total += 1;
      if (applicant.stage === 'new') newCount += 1;
      if (applicant.stage === 'shortlisted') shortlistedCount += 1;

      const key = applicant.pipelineStageId ?? applicant.stage;
      const label = applicant.pipelineStageName ?? stageLabel(applicant.stage);
      const current = stageCounts.get(key);
      stageCounts.set(key, {
        label,
        count: (current?.count ?? 0) + 1,
        // Tone comes from the applicant's stage, not the stage id, which may
        // be an opaque identifier for custom pipelines.
        tone: current?.tone ?? stageTone(applicant.stage),
      });
    }

    const stageSegments = [...stageCounts].map(([key, stage]) => ({
      key,
      label: stage.label,
      count: stage.count,
      tone: stage.tone,
    }));

    return { total, newCount, shortlistedCount, stageSegments };
  }, [applicants, vacancyId]);

  const summary = vacancy
    ? `A ${vacancy.department} role in ${vacancy.location}, with ${total} ${plural(
        total,
        'applicant',
      )}, created ${formatRelativeDate(vacancy.createdAt)}.`
    : '';
  const applicationLink = vacancy
    ? `https://swit.app/apply/${vacancy.slug ?? vacancy.id}`
    : '';

  const setSectionOpen = (section: WorkspaceSection, open: boolean) => {
    setOpenSections((current) => ({ ...current, [section]: open }));
  };

  const toggleSection = (section: WorkspaceSection) => {
    const nextOpen = !openSections[section];
    if (section === 'form' && nextOpen) setFormVisited(true);
    setSectionOpen(section, nextOpen);
  };

  if (!vacancy) {
    return (
      <Screen>
        <BackButton />
        <View style={styles.notFound}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.2}
            style={styles.title}>
            Vacancy not found
          </Text>
          <Text style={styles.summary}>
            This vacancy may have been removed or is no longer available in
            this workspace.
          </Text>
          <Tap
            onPress={() => router.replace('/(tabs)/vacancies')}
            accessibilityRole="link"
            accessibilityLabel="Return to vacancies"
            wrapperStyle={styles.returnWrap}
            style={styles.returnLink}>
            <Text style={styles.returnLabel}>Return to vacancies</Text>
          </Tap>
        </View>
      </Screen>
    );
  }

  const limitReached = !canCreateVacancy && vacancy.status !== 'open';

  const publishOrResume = () => {
    if (!canCreateVacancy) {
      hapticWarn();
      Alert.alert('Active vacancy limit reached', vacancyLimitMessage(plan), [
        { text: 'Not now', style: 'cancel' },
        { text: 'View plans', onPress: () => router.push('/plans') },
      ]);
      return;
    }

    setVacancyStatus(vacancy.id, 'open');
  };

  const pauseVacancy = () => setVacancyStatus(vacancy.id, 'paused');

  const closeVacancy = () => {
    hapticWarn();
    Alert.alert(
      'Close this vacancy?',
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

  const primaryAction = PRIMARY_ACTION[vacancy.status];
  const runPrimaryAction =
    vacancy.status === 'open' ? pauseVacancy : publishOrResume;

  const shareApplicationLink = async () => {
    const title = `Apply for ${vacancy.title}`;

    try {
      // iOS shows the url as its own item, so the message must not repeat it.
      await Share.share(
        Platform.OS === 'ios'
          ? { title, message: title, url: applicationLink }
          : { title, message: `${title}: ${applicationLink}` },
      );
    } catch {
      Alert.alert(
        'Couldn’t open sharing',
        'Press and hold the link to copy it, then send it yourself.',
      );
    }
  };

  return (
    <Screen>
      <Reveal index={0}>
        <View style={styles.topBar}>
          <BackButton />
          <Tag
            label={VACANCY_STATUS_LABELS[vacancy.status]}
            tone={STATUS_TONE[vacancy.status]}
          />
        </View>

        <View
          style={[
            styles.identity,
            vacancy.status === 'closed' && styles.closedContent,
          ]}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.2}
            style={styles.title}>
            {vacancy.title}
          </Text>
          <Animated.View key={summary} entering={fadeIn(240)}>
            <Text style={styles.summary}>{summary}</Text>
          </Animated.View>

          <View style={styles.properties}>
            <Property icon="briefcase" label={vacancy.type} />
            <Property
              icon="map-pin"
              label={`${vacancy.department}, ${vacancy.location}`}
            />
            <Property
              icon="clock"
              label={`Created ${formatRelativeDate(vacancy.createdAt)}`}
            />
          </View>
        </View>
      </Reveal>

      <Reveal index={1}>
        <View
          style={[
            styles.snapshot,
            vacancy.status === 'closed' && styles.closedContent,
          ]}>
          <View style={styles.statsRow}>
            <Stat label="Applicants" value={total} isFirst />
            <Stat label="New" value={newCount} />
            <Stat label="Shortlisted" value={shortlistedCount} />
          </View>
          <PipelineBar segments={stageSegments} />
        </View>
      </Reveal>

      <Reveal index={2}>
        <View style={styles.primaryAction}>
          {/* Pausing is the cautious option, so it stays soft; going live is
              the filled call to action. */}
          <ActionButton
            label={primaryAction.label}
            icon={primaryAction.icon}
            tone={vacancy.status === 'open' ? 'secondary' : 'primary'}
            onPress={runPrimaryAction}
          />
        </View>
      </Reveal>

      <Reveal index={3}>
        <Section
          section="applicants"
          count={total}
          open={openSections.applicants}
          onToggle={() => toggleSection('applicants')}>
          {loading ? (
            <PipelineSkeleton />
          ) : failed ? (
            <PipelineError onRetry={retry} />
          ) : (
            <VacancyApplicants
              vacancy={vacancy}
              initialApplicationId={applicationId}
              pipeline={pipeline}
              onPipelineChanged={retry}
            />
          )}
        </Section>
      </Reveal>

      <Reveal index={4}>
        <Section
          section="form"
          open={openSections.form}
          onToggle={() => toggleSection('form')}
          keepMounted={formVisited}>
          {formVisited ? <ApplicationFormBuilder vacancy={vacancy} /> : null}
        </Section>
      </Reveal>

      <Reveal index={5}>
        <Section
          section="share"
          open={openSections.share}
          onToggle={() => toggleSection('share')}>
          <View style={styles.shareContent}>
            <Text style={styles.shareDescription}>
              Candidates can open this link and submit an application without
              creating an account.
            </Text>
            <View style={styles.linkRow}>
              <View style={[styles.rowIcon, { backgroundColor: TONES.lime.bg }]}>
                <Feather name="link" size={16} color={COLORS.lime} />
              </View>
              <View style={styles.linkTextWrap}>
                <Text style={styles.rowTitle}>Application URL</Text>
                <Text
                  selectable
                  maxFontSizeMultiplier={1.2}
                  style={styles.applicationLink}>
                  {applicationLink}
                </Text>
              </View>
            </View>
            <ActionButton
              label="Share application link"
              icon="share-2"
              onPress={() => void shareApplicationLink()}
            />
          </View>
        </Section>
      </Reveal>

      <Reveal index={6}>
        <Section
          section="settings"
          open={openSections.settings}
          onToggle={() => toggleSection('settings')}>
          <View style={styles.settingsContent}>
            <View style={styles.settingRow}>
              <View style={styles.settingCopy}>
                <Text style={styles.rowTitle}>Vacancy status</Text>
                <Text style={styles.rowDetail}>
                  Control whether candidates can submit new applications.
                </Text>
              </View>
              <Tag
                label={VACANCY_STATUS_LABELS[vacancy.status]}
                tone={STATUS_TONE[vacancy.status]}
              />
            </View>

            {limitReached ? (
              <View style={styles.limitCallout}>
                <Text style={styles.limitText}>
                  {vacancyLimitMessage(plan)}
                </Text>
                <Tap
                  onPress={() => router.push('/plans')}
                  accessibilityRole="link"
                  accessibilityLabel="View plans"
                  wrapperStyle={styles.planLinkWrap}
                  style={styles.planLink}>
                  <Text style={styles.planLinkText}>View plans</Text>
                </Tap>
              </View>
            ) : null}

            {vacancy.status !== 'closed' && vacancy.status !== 'draft' ? (
              <View style={styles.dangerGroup}>
                <ActionButton
                  label="Close vacancy"
                  icon="x-circle"
                  tone="danger"
                  onPress={closeVacancy}
                />
              </View>
            ) : null}

            <View style={styles.recruitmentData}>
              <Text style={styles.rowTitle}>Recruitment data</Text>
              <Text style={styles.rowDetail}>
                Closing a vacancy does not delete its applications, candidate
                information or recruitment history.
              </Text>
              <View style={styles.totalRow}>
                <Text style={styles.propertyText}>Total applications</Text>
                <Text style={styles.totalValue}>{total}</Text>
              </View>
            </View>
          </View>
        </Section>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hidden: { display: 'none' },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  backWrap: { width: 44 },
  backButton: {
    alignItems: 'center',
    borderRadius: 10,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  identity: { marginTop: 16 },
  closedContent: { opacity: 0.62 },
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
  properties: {
    alignItems: 'center',
    columnGap: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    rowGap: 8,
  },
  tag: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  tagText: { fontFamily: 'Poppins', fontSize: 10, fontWeight: '600' },
  property: { alignItems: 'center', flexDirection: 'row', gap: 5 },
  propertyText: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 11,
    fontWeight: '500',
  },
  snapshot: {
    borderColor: COLORS.outline,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 22,
    overflow: 'hidden',
  },
  statsRow: { flexDirection: 'row' },
  stat: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  statDivider: {
    borderLeftColor: COLORS.outline,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  statLabel: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 11,
    fontWeight: '500',
  },
  statValue: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 36,
    marginTop: 2,
  },
  pipeline: {
    borderTopColor: COLORS.outline,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pipelineBar: {
    backgroundColor: COLORS.steel,
    borderRadius: 3,
    height: 6,
    overflow: 'hidden',
  },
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
  primaryAction: { marginTop: 16 },
  actionButtonWrap: { borderRadius: 12 },
  actionButton: {
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 8,
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  actionLabel: {
    color: '#ffffff',
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
  },
  secondaryLabel: { color: COLORS.mist },
  dangerLabel: { color: COLORS.dangerIcon },
  section: { marginTop: 26 },
  sectionToggleWrap: { marginLeft: -4 },
  sectionToggle: {
    alignItems: 'center',
    borderRadius: 6,
    flexDirection: 'row',
    gap: 4,
    minHeight: 36,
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
  bleedInner: { paddingHorizontal: 8 },
  rowIcon: {
    alignItems: 'center',
    borderRadius: 8,
    height: 32,
    justifyContent: 'center',
    marginRight: 12,
    width: 32,
  },
  callout: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    marginTop: 8,
    paddingVertical: 10,
  },
  calloutCopy: { flex: 1, minWidth: 0 },
  calloutDetail: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  rowTitle: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
  },
  // Text links keep their label aligned with the page edge while the press
  // fill and touch area extend past it.
  retryWrap: { alignSelf: 'flex-start', marginLeft: -8, marginTop: 6 },
  retryButton: {
    alignItems: 'center',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  retryLabel: {
    color: COLORS.lime,
    fontFamily: 'Poppins',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingLabel: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  loadingText: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
  },
  skeletonRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    marginTop: 14,
    minHeight: 64,
    paddingVertical: 6,
  },
  skeletonAvatar: {
    backgroundColor: COLORS.steel,
    borderRadius: 20,
    height: 40,
    marginRight: 16,
    width: 40,
  },
  skeletonLines: { flex: 1, gap: 7, paddingTop: 3 },
  skeletonLine: { backgroundColor: COLORS.steel, borderRadius: 4, height: 10 },
  skeletonLineLong: { width: '58%' },
  skeletonLineShort: { width: '38%' },
  skeletonTag: {
    backgroundColor: COLORS.steel,
    borderRadius: 6,
    height: 16,
    marginTop: 3,
    width: 70,
  },
  shareContent: { paddingTop: 6 },
  shareDescription: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 8,
  },
  linkRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    paddingVertical: 12,
  },
  linkTextWrap: { flex: 1, minWidth: 0 },
  applicationLink: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  settingsContent: { paddingTop: 6 },
  settingRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  settingCopy: { flex: 1, minWidth: 0 },
  rowDetail: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 3,
  },
  limitCallout: {
    backgroundColor: TONES.violet.bg,
    borderRadius: 10,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  limitText: {
    color: COLORS.violet,
    fontFamily: 'PT Serif',
    fontSize: 13,
    lineHeight: 20,
  },
  planLinkWrap: { alignSelf: 'flex-start', marginLeft: -4 },
  planLink: {
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 4,
  },
  planLinkText: {
    color: COLORS.violet,
    fontFamily: 'Poppins',
    fontSize: 12,
    fontWeight: '600',
  },
  dangerGroup: {
    borderTopColor: COLORS.outline,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
    paddingTop: 12,
  },
  recruitmentData: {
    borderTopColor: COLORS.outline,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 16,
    paddingTop: 14,
  },
  totalRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    minHeight: 36,
  },
  totalValue: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
  },
  notFound: { marginTop: 18 },
  returnWrap: { alignSelf: 'flex-start', marginLeft: -8, marginTop: 6 },
  returnLink: {
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  returnLabel: {
    color: COLORS.lime,
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
  },
});