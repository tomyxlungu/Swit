
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Modal,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';

import {
    ApplicantCard,
    ApplicantDetailModal,
    EmptyState,
    FilterChips,
    SearchField,
    SectionHeader,
} from '@/components/workspace';
import {
    applicantStageForPipelineStage,
    type PipelineStage,
} from '@/constants/recruitment';
import type { Applicant, Vacancy } from '@/constants/workspace';
import { useWorkspace } from '@/context/workspace';
import type { VacancyPipeline } from '@/db';

type Props = {
  vacancy: Vacancy;
  pipeline: VacancyPipeline | null;
  onPipelineChanged: () => void;
  initialApplicationId?: string;
};

function applicantMatchesStage(applicant: Applicant, stageId: string) {
  return applicant.pipelineStageId === stageId;
}

function applicantMatchesFallbackStage(
  applicant: Applicant,
  stageName: string,
  stageKind: 'active' | 'hired' | 'rejected' | 'withdrawn',
) {
  return (
    applicant.stage ===
    applicantStageForPipelineStage(stageName, stageKind)
  );
}

export function VacancyApplicants({
  vacancy,
  pipeline,
  onPipelineChanged,
  initialApplicationId,
}: Props) {
  const {
    applicants,
    setApplicantStage,
    setApplicantPipelineStage,
    archivePipelineStage,
    createPipelineStage,
    reorderPipelineStages,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const openedInitialApplicationId = useRef<string | null>(null);
  const [manageStagesVisible, setManageStagesVisible] = useState(false);

  const [archivingStageId, setArchivingStageId] = useState<string | null>(
    null,
  );
  const [newStageName, setNewStageName] = useState('');
  const [creatingStage, setCreatingStage] = useState(false);
  const [reorderingStages, setReorderingStages] = useState(false);

  const vacancyApplicants = useMemo(
    () => applicants.filter((applicant) => applicant.vacancyId === vacancy.id),
    [applicants, vacancy.id],
  );

  const stages = useMemo(() => pipeline?.stages ?? [], [pipeline?.stages]);

  const activeStageCount = stages.filter(
    (stage) => stage.kind === 'active',
  ).length;

  const shortlistedStage = stages.find(
    (stage) => stage.name.toLowerCase() === 'shortlisted',
  );

  const counts = useMemo(() => {
    const next: Record<string, number> = { all: vacancyApplicants.length };

    for (const stage of stages) {
      next[stage.id] = vacancyApplicants.filter((applicant) =>
        applicant.pipelineStageId
          ? applicantMatchesStage(applicant, stage.id)
          : applicantMatchesFallbackStage(
              applicant,
              stage.name,
              stage.kind,
            ),
      ).length;
    }

    return next;
  }, [stages, vacancyApplicants]);

  const visible = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const activeStage = stages.find((stage) => stage.id === stageFilter);

    return vacancyApplicants.filter((applicant) => {
      if (activeStage) {
        const matches = applicant.pipelineStageId
          ? applicantMatchesStage(applicant, activeStage.id)
          : applicantMatchesFallbackStage(
              applicant,
              activeStage.name,
              activeStage.kind,
            );

        if (!matches) return false;
      }

      if (!normalizedQuery) return true;

      return [applicant.name, applicant.headline, applicant.email]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [query, stageFilter, stages, vacancyApplicants]);

  const selected =
    vacancyApplicants.find((applicant) => applicant.id === selectedId) ?? null;

  useEffect(() => {
    if (
      !initialApplicationId ||
      openedInitialApplicationId.current === initialApplicationId
    ) {
      return;
    }

    const applicant = vacancyApplicants.find(
      (item) => item.applicationId === initialApplicationId,
    );
    if (!applicant) return;

    openedInitialApplicationId.current = initialApplicationId;

    const timeout = setTimeout(() => {
      setSelectedId(applicant.id);
    }, 0);

    return () => clearTimeout(timeout);
  }, [initialApplicationId, vacancyApplicants]);

  const shortlist = (applicant: Applicant) => {
    if (shortlistedStage) {
      setApplicantPipelineStage(applicant.id, shortlistedStage);
      return;
    }

    setApplicantStage(applicant.id, 'shortlisted');
  };

  // Create a new active stage for this vacancy.
  const addStage = async () => {
    const name = newStageName.trim();

    if (!name) {
      Alert.alert(
        'Stage name required',
        'Enter a name for your new stage.',
      );
      return;
    }

    if (name.length > 60) {
      Alert.alert(
        'Stage name too long',
        'Stage names cannot exceed 60 characters.',
      );
      return;
    }

    try {
      setCreatingStage(true);

      const createdStage = await createPipelineStage(vacancy.id, name);

      setNewStageName('');
      setStageFilter(createdStage.id);

      // Reload the vacancy pipeline to display the new stage.
      onPipelineChanged();
    } catch (error) {
      Alert.alert(
        'Could not create stage',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setCreatingStage(false);
    }
  };

  // Change stage order without changing applicant assignments.
  const moveStage = async (stageId: string, direction: -1 | 1) => {
    if (reorderingStages || creatingStage || archivingStageId !== null) {
      return;
    }

    const currentIds = stages.map((stage) => stage.id);
    const currentIndex = currentIds.indexOf(stageId);
    const nextIndex = currentIndex + direction;

    if (
      currentIndex < 0 ||
      nextIndex < 0 ||
      nextIndex >= currentIds.length
    ) {
      return;
    }

    const reorderedIds = [...currentIds];
    [reorderedIds[currentIndex], reorderedIds[nextIndex]] = [
      reorderedIds[nextIndex],
      reorderedIds[currentIndex],
    ];

    try {
      setReorderingStages(true);
      await reorderPipelineStages(vacancy.id, reorderedIds);
      onPipelineChanged();
    } catch (error) {
      Alert.alert(
        'Could not reorder stages',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setReorderingStages(false);
    }
  };

  // Archive an existing stage without deleting its history.
  const requestArchive = (stage: PipelineStage) => {
    const applicantCount = counts[stage.id] ?? 0;
    const isLastActiveStage =
      stage.kind === 'active' && activeStageCount <= 1;

    if (applicantCount > 0) {
      Alert.alert(
        'Stage is not empty',
        `Move all ${applicantCount} ${
          applicantCount === 1 ? 'applicant' : 'applicants'
        } out of "${stage.name}" before archiving it.`,
      );
      return;
    }

    if (isLastActiveStage) {
      Alert.alert(
        'Stage required',
        'Your recruitment pipeline must always have at least one active stage.',
      );
      return;
    }

    Alert.alert(
      `Archive "${stage.name}"?`,
      'This stage will disappear from the active pipeline. Its historical records will be preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive stage',
          style: 'destructive',
          onPress: () => {
            setArchivingStageId(stage.id);

            void archivePipelineStage(vacancy.id, stage.id)
              .then(() => {
                if (stageFilter === stage.id) {
                  setStageFilter('all');
                }

                setManageStagesVisible(false);
                onPipelineChanged();

                Alert.alert(
                  'Stage archived',
                  `"${stage.name}" has been archived successfully.`,
                );
              })
              .catch((error: unknown) => {
                Alert.alert(
                  'Could not archive stage',
                  error instanceof Error
                    ? error.message
                    : 'Something went wrong. Please try again.',
                );
              })
              .finally(() => {
                setArchivingStageId(null);
              });
          },
        },
      ],
    );
  };

  const options = [
    { key: 'all', label: 'All', count: counts.all },
    ...stages.map((stage) => ({
      key: stage.id,
      label: stage.name,
      count: counts[stage.id] ?? 0,
    })),
  ];

  return (
    <View>
      <SectionHeader
        title="Applicants"
        count={vacancyApplicants.length}
        actionLabel="Global inbox"
        onAction={() => router.push('/applicants')}
      />

      <Text className="mt-1 font-pt-serif text-[13px] leading-[20px] text-muted">
        Everyone who applied to this role, organised by the stages you use.
      </Text>

      <View className="mt-4 flex-row items-center justify-between">
        <Text className="font-poppins text-[11px] font-medium text-muted">
          Filter by stage
        </Text>

        <Pressable
          onPress={() => setManageStagesVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Manage recruitment stages"
          className="active:opacity-60">
          <Text className="font-poppins text-[11px] font-semibold text-electric">
            Manage stages
          </Text>
        </Pressable>
      </View>

      <View className="mt-2">
        <FilterChips
          options={options}
          value={stageFilter}
          onChange={setStageFilter}
        />
      </View>

      <View className="mt-4">
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search this vacancy"
        />
      </View>

      <View className="mt-4 gap-3">
        {visible.length > 0 ? (
          visible.map((applicant) => (
            <ApplicantCard
              key={applicant.id}
              applicant={applicant}
              vacancyTitle={vacancy.title}
              onOpen={() => setSelectedId(applicant.id)}
              onShortlist={() => shortlist(applicant)}
            />
          ))
        ) : (
          <EmptyState
            icon="users"
            title={
              vacancyApplicants.length === 0
                ? 'No applications yet'
                : 'No matching applicants'
            }
            description={
              vacancyApplicants.length === 0
                ? 'Share the application link and new candidates will land here in the New stage.'
                : 'Try a different stage or clear your search.'
            }
          />
        )}
      </View>

      {/* Stage management modal */}
      <Modal
        visible={manageStagesVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setManageStagesVisible(false)}>
        <View className="flex-1 justify-end bg-carbon/50">
          <Pressable
            className="absolute inset-0"
            onPress={() => setManageStagesVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="Close stage manager"
          />

          <View className="max-h-[85%] rounded-t-[28px] border-t border-outline bg-surface px-5 pb-8 pt-6">
            {/* Header */}
            <View className="flex-row items-center justify-between">
              <Text className="font-poppins text-[18px] font-semibold text-mist">
                Manage stages
              </Text>

              <Pressable
                onPress={() => setManageStagesVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Done managing stages"
                className="rounded-full bg-electric px-4 py-2">
                <Text className="font-poppins text-[11px] font-semibold text-white">
                  Done
                </Text>
              </Pressable>
            </View>

            <Text className="mt-2 font-pt-serif text-[13px] leading-[20px] text-muted">
              Customise the recruitment process for this vacancy. Archive
              unused stages once their applicants have been moved.
            </Text>

            {/* Create stage */}
            <View className="mt-4 rounded-2xl border border-outline bg-surface p-4">
              <Text className="font-poppins text-[12px] font-semibold text-mist">
                Add a stage
              </Text>

              <Text className="mt-1 font-pt-serif text-[11.5px] leading-[18px] text-steel">
                Create a custom step in this vacancy&apos;s recruitment process.
              </Text>

              <View className="mt-3 flex-row items-center gap-2">
                <TextInput
                  value={newStageName}
                  onChangeText={setNewStageName}
                  placeholder="e.g. Phone screening"
                  placeholderTextColor="#a3aab3"
                  maxLength={60}
                  autoCapitalize="words"
                  autoCorrect={false}
                  returnKeyType="done"
                  editable={!creatingStage}
                  onSubmitEditing={() => void addStage()}
                  className="h-11 flex-1 rounded-xl border border-outline bg-surface-raised px-3 font-poppins text-[12px] text-mist"
                />

                <Pressable
                  onPress={() => void addStage()}
                  disabled={creatingStage || !newStageName.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="Add recruitment stage"
                  accessibilityState={{
                    disabled: creatingStage || !newStageName.trim(),
                  }}
                  className={`h-11 min-w-[76px] items-center justify-center rounded-xl px-4 ${
                    creatingStage || !newStageName.trim()
                      ? 'bg-surface-raised'
                      : 'bg-electric active:opacity-70'
                  }`}>
                  <Text className="font-poppins text-[11px] font-semibold text-white">
                    {creatingStage ? 'Adding...' : 'Add'}
                  </Text>
                </Pressable>
              </View>

              <Text className="mt-2 font-pt-serif text-[10.5px] text-muted">
                Maximum 60 characters. Stage names must be unique within this
                vacancy.
              </Text>
            </View>

            {/* Existing stages */}
            <Text className="mb-1 mt-5 font-poppins text-[11px] font-semibold uppercase tracking-[1.4px] text-muted">
              Current stages
            </Text>

            <ScrollView
              className="mt-2"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 10, paddingBottom: 12 }}>
              {stages.map((stage, index) => {
                const applicantCount = counts[stage.id] ?? 0;
                const isLastActiveStage =
                  stage.kind === 'active' && activeStageCount <= 1;
                const isArchiving = archivingStageId === stage.id;
                const busy =
                  reorderingStages ||
                  creatingStage ||
                  archivingStageId !== null;

                const disabled =
                  busy || applicantCount > 0 || isLastActiveStage;

                return (
                  <View
                    key={stage.id}
                    className="flex-row items-center justify-between rounded-2xl border border-outline bg-surface px-4 py-3">
                    <View className="flex-1 pr-3">
                      <Text className="font-poppins text-[12px] font-semibold text-mist">
                        {stage.name}
                      </Text>

                      <Text className="mt-1 font-pt-serif text-[11px] text-steel">
                        {applicantCount}{' '}
                        {applicantCount === 1 ? 'applicant' : 'applicants'}
                        {isLastActiveStage ? ' · Required' : ''}
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-2">
                      <View className="flex-row items-center gap-1">
                        <Pressable
                          onPress={() => void moveStage(stage.id, -1)}
                          disabled={busy || index === 0}
                          accessibilityRole="button"
                          accessibilityLabel={`Move ${stage.name} up`}
                          accessibilityState={{ disabled: busy || index === 0 }}
                          className={`h-9 w-9 items-center justify-center rounded-full ${
                            busy || index === 0
                              ? 'bg-surface-raised'
                              : 'bg-white/5 active:opacity-60'
                          }`}>
                          <Text
                            className={`text-[17px] font-semibold ${
                              busy || index === 0
                                ? 'text-muted'
                                : 'text-mist'
                            }`}>
                            ↑
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => void moveStage(stage.id, 1)}
                          disabled={busy || index === stages.length - 1}
                          accessibilityRole="button"
                          accessibilityLabel={`Move ${stage.name} down`}
                          accessibilityState={{
                            disabled: busy || index === stages.length - 1,
                          }}
                          className={`h-9 w-9 items-center justify-center rounded-full ${
                            busy || index === stages.length - 1
                              ? 'bg-surface-raised'
                              : 'bg-white/5 active:opacity-60'
                          }`}>
                          <Text
                            className={`text-[17px] font-semibold ${
                              busy || index === stages.length - 1
                                ? 'text-muted'
                                : 'text-mist'
                            }`}>
                            ↓
                          </Text>
                        </Pressable>
                      </View>

                      <Pressable
                        onPress={() => requestArchive(stage)}
                        disabled={disabled}
                        accessibilityRole="button"
                        accessibilityLabel={`Archive ${stage.name}`}
                        accessibilityState={{ disabled }}
                        className={`rounded-full px-3.5 py-2 ${
                          disabled
                            ? 'bg-surface-raised'
                            : 'bg-[#3a2024] active:opacity-70'
                        }`}>
                        <Text
                          className={`font-poppins text-[10px] font-semibold ${
                            disabled ? 'text-muted' : 'text-[#ffb4ab]'
                          }`}>
                          {isArchiving
                            ? 'Archiving...'
                            : applicantCount > 0
                              ? 'In use'
                              : isLastActiveStage
                                ? 'Required'
                                : 'Archive'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ApplicantDetailModal
        applicant={selected}
        vacancyTitle={vacancy.title}
        onClose={() => setSelectedId(null)}
        onStageChange={(stage) => {
          if (!selected) return;
          return setApplicantStage(selected.id, stage);
        }}
        pipelineStages={stages}
        onPipelineStageChange={(stage) => {
          if (!selected) return;
          return setApplicantPipelineStage(selected.id, stage);
        }}
      />
    </View>
  );
}
