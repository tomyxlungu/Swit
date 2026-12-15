import Feather from '@react-native-vector-icons/feather';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { fadeOut, rise, settle } from '@/components/motion';
import {
  ApplicantDetailModal,
  Avatar,
  EmptyState,
  FilterChips,
  Screen,
  SearchField,
  SectionHeader,
  StatusPill,
} from '@/components/workspace';
import { SWIT_COLORS } from '@/constants/theme';
import {
  formatRelativeDate,
  STAGE_LABELS,
  type Applicant,
  type ApplicantStage,
} from '@/constants/workspace';
import { useWorkspace } from '@/context/workspace';

type Filter = 'all' | ApplicantStage;
type StageTone = { color: string; background: string };

const COLORS = SWIT_COLORS;
const SEARCH_THRESHOLD = 5;
const STAGE_ORDER: ApplicantStage[] = [
  'new',
  'reviewing',
  'shortlisted',
  'rejected',
];

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'new', label: STAGE_LABELS.new },
  { key: 'reviewing', label: STAGE_LABELS.reviewing },
  { key: 'shortlisted', label: STAGE_LABELS.shortlisted },
  { key: 'rejected', label: STAGE_LABELS.rejected },
];

const STAGE_TONES: Record<ApplicantStage, StageTone> = {
  new: { color: '#8ca0ff', background: '#202d55' },
  reviewing: { color: COLORS.violet, background: '#332a43' },
  shortlisted: { color: COLORS.lime, background: '#303c18' },
  rejected: { color: COLORS.muted, background: COLORS.steelRaised },
};

function plural(count: number, singular: string, multiple = `${singular}s`) {
  return count === 1 ? singular : multiple;
}

function ApplicantSnapshot({
  total,
  newCount,
  shortlisted,
  counts,
}: {
  total: number;
  newCount: number;
  shortlisted: number;
  counts: Record<Filter, number>;
}) {
  const stages = STAGE_ORDER.filter((stage) => counts[stage] > 0);

  return (
    <View style={styles.snapshot}>
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text numberOfLines={1} style={styles.statLabel}>
            Applicants
          </Text>
          <Text style={styles.statValue}>{total}</Text>
        </View>
        <View style={[styles.stat, styles.statDivider]}>
          <Text numberOfLines={1} style={styles.statLabel}>
            To review
          </Text>
          <Text
            style={[
              styles.statValue,
              newCount > 0 && { color: COLORS.lime },
            ]}>
            {newCount}
          </Text>
        </View>
        <View style={[styles.stat, styles.statDivider]}>
          <Text numberOfLines={1} style={styles.statLabel}>
            Shortlisted
          </Text>
          <Text
            style={[
              styles.statValue,
              shortlisted > 0 && { color: COLORS.violet },
            ]}>
            {shortlisted}
          </Text>
        </View>
      </View>

      {stages.length > 0 ? (
        <View
          accessible
          accessibilityLabel={`Applicant pipeline: ${stages
            .map((stage) => `${counts[stage]} ${STAGE_LABELS[stage]}`)
            .join(', ')}`}
          style={styles.pipeline}>
          <View style={styles.pipelineBar}>
            {stages.map((stage) => (
              <View
                key={stage}
                style={[
                  styles.pipelineSegment,
                  {
                    backgroundColor: STAGE_TONES[stage].color,
                    flex: counts[stage],
                  },
                ]}
              />
            ))}
          </View>
          <View style={styles.pipelineLegend}>
            {stages.map((stage) => (
              <View key={stage} style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: STAGE_TONES[stage].color },
                  ]}
                />
                <Text style={styles.legendText}>
                  {counts[stage]} {STAGE_LABELS[stage].toLowerCase()}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function ApplicantRow({
  applicant,
  vacancyTitle,
  index,
  isLast,
  onOpen,
}: {
  applicant: Applicant;
  vacancyTitle: string;
  index: number;
  isLast: boolean;
  onOpen: () => void;
}) {
  return (
    <Animated.View entering={rise(index)} exiting={fadeOut(140)} layout={settle}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Review ${applicant.name}, ${STAGE_LABELS[applicant.stage]}, applied ${formatRelativeDate(applicant.appliedAt)}`}
        accessibilityHint="Opens the applicant profile"
        className="active:bg-surface-raised"
        style={[styles.applicantRow, !isLast && styles.applicantRowDivider]}>
        <View style={styles.rowBody}>
          <View style={styles.rowTop}>
            <Avatar name={applicant.name} size={36} />
            <View style={styles.rowIdentity}>
              <Text numberOfLines={1} style={styles.applicantName}>
                {applicant.name}
              </Text>
              <Text numberOfLines={1} style={styles.headline}>
                {applicant.headline}
              </Text>
            </View>
            <StatusPill tone={applicant.stage} />
          </View>

          <View style={styles.rowMeta}>
            <Feather name="briefcase" size={12} color={COLORS.muted} />
            <Text numberOfLines={1} style={styles.metaText}>
              {vacancyTitle}
            </Text>
            <View style={styles.metaDot} />
            <Text style={styles.metaText}>
              {formatRelativeDate(applicant.appliedAt)}
            </Text>
            <Feather
              name="chevron-right"
              size={16}
              color={COLORS.muted}
              style={styles.rowChevron}
            />
          </View>

          {applicant.skills.length > 0 ? (
            <View style={styles.skills}>
              {applicant.skills.slice(0, 3).map((skill) => (
                <View key={skill} style={styles.skillTag}>
                  <Text numberOfLines={1} style={styles.skillText}>
                    {skill}
                  </Text>
                </View>
              ))}
              {applicant.skills.length > 3 ? (
                <Text style={styles.moreSkills}>
                  +{applicant.skills.length - 3}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

function LoadingState() {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading applicants"
      style={styles.loading}>
      <View style={styles.skeletonSnapshot} />
      <View style={styles.skeletonHeading} />
      {[0, 1, 2].map((key) => (
        <View key={key} style={styles.skeletonRow}>
          <View style={styles.skeletonAvatar} />
          <View style={styles.skeletonLines}>
            <View style={[styles.skeletonLine, { width: '58%' }]} />
            <View style={[styles.skeletonLine, { width: '42%' }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function ApplicantsScreen() {
  const { vacancies, applicants, isLoading, setApplicantStage } =
    useWorkspace();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const next: Record<Filter, number> = {
      all: applicants.length,
      new: 0,
      reviewing: 0,
      shortlisted: 0,
      rejected: 0,
    };

    for (const applicant of applicants) next[applicant.stage] += 1;
    return next;
  }, [applicants]);

  const vacanciesById = useMemo(
    () => new Map(vacancies.map((vacancy) => [vacancy.id, vacancy.title])),
    [vacancies],
  );
  const vacancyTitle = (vacancyId: string) =>
    vacanciesById.get(vacancyId) ?? 'Unknown role';

  const normalizedQuery = query.trim().toLowerCase();
  const visibleApplicants = useMemo(
    () =>
      applicants
        .filter((applicant) => {
          if (filter !== 'all' && applicant.stage !== filter) return false;
          if (!normalizedQuery) return true;

          return [
            applicant.name,
            applicant.headline,
            applicant.location,
            ...applicant.skills,
            vacanciesById.get(applicant.vacancyId) ?? 'Unknown role',
          ]
            .join(' ')
            .toLowerCase()
            .includes(normalizedQuery);
        })
        .sort(
          (first, second) =>
            new Date(second.appliedAt).getTime() -
            new Date(first.appliedAt).getTime(),
        ),
    [applicants, filter, normalizedQuery, vacanciesById],
  );

  const selectedApplicant =
    applicants.find((applicant) => applicant.id === selectedId) ?? null;
  const hasFilters = filter !== 'all' || query.trim().length > 0;
  const hasNoApplicants = applicants.length === 0;
  const summary = isLoading
    ? ' '
    : hasNoApplicants
      ? 'Applications from your vacancies will appear here.'
      : `${applicants.length} ${plural(applicants.length, 'application')} across ${vacancies.length} ${plural(vacancies.length, 'vacancy')}.`;

  const clearFilters = () => {
    setFilter('all');
    setQuery('');
  };

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text accessibilityRole="header" style={styles.title}>
            Applicants
          </Text>
          <Text style={styles.summary}>{summary}</Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{applicants.length}</Text>
        </View>
      </View>

      {isLoading ? (
        <LoadingState />
      ) : (
        <>
          <Animated.View entering={rise(0)}>
            <ApplicantSnapshot
              total={applicants.length}
              newCount={counts.new}
              shortlisted={counts.shortlisted}
              counts={counts}
            />
          </Animated.View>

          <View style={styles.subpages}>
            <Text style={styles.eyebrow}>Pipeline</Text>
            <FilterChips
              options={FILTERS.map((option) => ({
                ...option,
                count: counts[option.key],
              }))}
              value={filter}
              onChange={(key) => setFilter(key as Filter)}
            />
          </View>

          {applicants.length >= SEARCH_THRESHOLD || query ? (
            <View style={styles.search}>
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder="Search names, roles or skills"
              />
            </View>
          ) : null}

          <View style={styles.listSection}>
            <SectionHeader
              title={filter === 'all' ? 'Applicant pool' : STAGE_LABELS[filter]}
              count={visibleApplicants.length}
              actionLabel={hasFilters ? 'Clear' : undefined}
              onAction={hasFilters ? clearFilters : undefined}
            />

            {visibleApplicants.length > 0 ? (
              <Text style={styles.listHint}>Newest applications first</Text>
            ) : null}

            <View style={styles.list}>
              {visibleApplicants.length > 0 ? (
                visibleApplicants.map((applicant, index) => (
                  <ApplicantRow
                    key={applicant.id}
                    applicant={applicant}
                    vacancyTitle={vacancyTitle(applicant.vacancyId)}
                    index={index}
                    isLast={index === visibleApplicants.length - 1}
                    onOpen={() => setSelectedId(applicant.id)}
                  />
                ))
              ) : (
                <EmptyState
                  icon="users"
                  title={
                    hasNoApplicants
                      ? 'No applicants yet'
                      : normalizedQuery
                        ? 'No applicants match'
                        : `No ${STAGE_LABELS[filter as ApplicantStage].toLowerCase()} applicants`
                  }
                  description={
                    hasNoApplicants
                      ? 'When someone applies to one of your vacancies, they will appear here.'
                      : 'Try another stage or clear your search to see everyone again.'
                  }
                  actionLabel={hasFilters ? 'Clear filters' : undefined}
                  actionIcon="rotate-ccw"
                  onAction={hasFilters ? clearFilters : undefined}
                />
              )}
            </View>
          </View>
        </>
      )}

      <ApplicantDetailModal
        applicant={selectedApplicant}
        vacancyTitle={
          selectedApplicant
            ? vacancyTitle(selectedApplicant.vacancyId)
            : 'Unknown role'
        }
        onClose={() => setSelectedId(null)}
        onStageChange={(stage) => {
          if (selectedApplicant) {
            return setApplicantStage(selectedApplicant.id, stage);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  countBadge: {
    alignItems: 'center',
    backgroundColor: COLORS.steelRaised,
    borderRadius: 10,
    height: 40,
    justifyContent: 'center',
    marginTop: 2,
    minWidth: 40,
    paddingHorizontal: 10,
  },
  countText: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
  },

  snapshot: {
    borderColor: COLORS.outline,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 24,
    overflow: 'hidden',
  },
  statsRow: { flexDirection: 'row' },
  stat: { flex: 1, minWidth: 0, paddingHorizontal: 12, paddingVertical: 12 },
  statDivider: {
    borderLeftColor: COLORS.outline,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  statLabel: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 10,
    fontWeight: '500',
  },
  statValue: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 25,
    fontWeight: '700',
    lineHeight: 34,
    marginTop: 2,
  },
  pipeline: {
    borderTopColor: COLORS.outline,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pipelineBar: {
    borderRadius: 3,
    flexDirection: 'row',
    gap: 2,
    height: 6,
    overflow: 'hidden',
  },
  pipelineSegment: { height: 6 },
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
    fontSize: 10,
    fontWeight: '500',
  },

  subpages: { marginTop: 24 },
  eyebrow: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 9,
    textTransform: 'uppercase',
  },
  search: { marginTop: 12 },
  listSection: { marginTop: 26 },
  listHint: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
    marginTop: 4,
  },
  list: { marginTop: 8 },

  applicantRow: {
    alignItems: 'flex-start',
    borderRadius: 10,
    flexDirection: 'row',
    marginHorizontal: -8,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  applicantRowDivider: {
    borderBottomColor: COLORS.outline,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowBody: { flex: 1, minWidth: 0 },
  rowTop: { alignItems: 'center', flexDirection: 'row', gap: 9 },
  rowIdentity: { flex: 1, minWidth: 0 },
  applicantName: {
    color: COLORS.mist,
    fontFamily: 'Poppins',
    fontSize: 13,
    fontWeight: '600',
  },
  headline: {
    color: COLORS.muted,
    fontFamily: 'PT Serif',
    fontSize: 12,
    marginTop: 1,
  },
  rowMeta: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 8,
    minWidth: 0,
  },
  metaText: {
    color: COLORS.muted,
    flexShrink: 1,
    fontFamily: 'Poppins',
    fontSize: 10,
    fontWeight: '500',
    marginLeft: 5,
  },
  metaDot: {
    backgroundColor: COLORS.muted,
    borderRadius: 2,
    height: 3,
    marginHorizontal: 7,
    width: 3,
  },
  rowChevron: { marginLeft: 'auto' },
  skills: { alignItems: 'center', flexDirection: 'row', gap: 6, marginTop: 8 },
  skillTag: {
    backgroundColor: COLORS.steelRaised,
    borderRadius: 5,
    maxWidth: 100,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  skillText: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 9,
    fontWeight: '500',
  },
  moreSkills: {
    color: COLORS.muted,
    fontFamily: 'Poppins',
    fontSize: 9,
    fontWeight: '600',
  },

  loading: { marginTop: 24 },
  skeletonSnapshot: {
    backgroundColor: COLORS.steel,
    borderRadius: 12,
    height: 116,
  },
  skeletonHeading: {
    backgroundColor: COLORS.steel,
    borderRadius: 6,
    height: 16,
    marginTop: 28,
    width: 130,
  },
  skeletonRow: { alignItems: 'center', flexDirection: 'row', marginTop: 18 },
  skeletonAvatar: {
    backgroundColor: COLORS.steel,
    borderRadius: 18,
    height: 36,
    marginRight: 12,
    width: 36,
  },
  skeletonLines: { flex: 1, gap: 8 },
  skeletonLine: { backgroundColor: COLORS.steel, borderRadius: 4, height: 10 },
});
