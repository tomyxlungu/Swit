import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
    ActivityIndicator,
    Alert,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type {
    PipelineStage,
    PipelineStageKind,
} from '@/constants/recruitment';
import {
    formatRelativeDate,
    type Applicant,
    type ApplicantStage,
} from '@/constants/workspace';
import { useWorkspace } from '@/context/workspace';
import type {
    ApplicationActivity,
    ApplicationSubmission,
    ApplicationSubmissionField,
} from '@/db';

import {
    mediaItemsForField,
    type ApplicantMediaItem,
} from './applicant-media';
import { ApplicantMediaViewer } from './applicant-media-viewer';
import {
    ApplicationAnswer,
    SubmittedAnswerActions,
} from './application-answer';
import { Avatar } from './avatar';
import { StatusPill } from './status-pill';

const COLORS = {
  carbon: '#101114',
  lime: '#c6f04a',
  limeDark: '#3f5200',
  mist: '#eef0f2',
  steel: '#a3aab3',
  electric: '#2547e8',
  electricLight: '#b8c5ff',
  violet: '#a88be8',
  alert: '#b42318',
} as const;

const EMPTY_MEDIA_ITEMS: ApplicantMediaItem[] = [];

function toneForPipelineStage(
  kind: PipelineStageKind,
): 'reviewing' | 'shortlisted' | 'rejected' {
  if (kind === 'hired') return 'shortlisted';
  if (kind === 'rejected' || kind === 'withdrawn') return 'rejected';
  return 'reviewing';
}

function formatActivityTimestamp(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return 'Unknown time';
  const now = new Date();
  const time = date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (date.toDateString() === now.toDateString()) {
    return `Today, ${time}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday, ${time}`;
  }

  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';

  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }

  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

type ActivityPresentation = {
  icon: FeatherIconName;
  color: string;
  container: string;
  label: string;
};

function activityPresentation(
  type: ApplicationActivity['type'],
): ActivityPresentation {
  switch (type) {
    case 'submitted':
      return {
        icon: 'file-text',
        color: COLORS.electricLight,
        container: 'bg-[#202d55]',
        label: 'Application received',
      };
    case 'stage_changed':
      return {
        icon: 'git-branch',
        color: COLORS.violet,
        container: 'bg-[#332a43]',
        label: 'Stage changed',
      };
    case 'note':
      return {
        icon: 'message-square',
        color: COLORS.limeDark,
        container: 'bg-lime/50',
        label: 'Internal note',
      };
    default:
      return {
        icon: 'activity',
        color: COLORS.steel,
        container: 'bg-surface-raised',
        label: 'Activity',
      };
  }
}

type ActivityItemProps = {
  item: ApplicationActivity;
  isLast: boolean;
};

function ActivityItem({ item, isLast }: ActivityItemProps) {
  const presentation = activityPresentation(item.type);
  const stageDetail =
    item.type === 'stage_changed'
      ? `${item.fromStageName ?? 'Previous stage'} → ${
          item.toStageName ?? 'New stage'
        }`
      : item.type === 'submitted' && item.toStageName
        ? `Added to ${item.toStageName}`
        : null;

  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <View
          className={`h-8 w-8 items-center justify-center rounded-full ${presentation.container}`}>
          <Feather
            name={presentation.icon}
            size={14}
            color={presentation.color}
          />
        </View>
        {isLast ? null : <View className="mt-1 w-px flex-1 bg-outline" />}
      </View>

      <View className={`flex-1 ${isLast ? '' : 'pb-4'}`}>
        <View className="flex-row items-start justify-between gap-3">
          <Text className="flex-1 font-poppins text-[10px] font-semibold uppercase tracking-[0.9px] text-mist">
            {presentation.label}
          </Text>
          <Text className="font-poppins text-[10px] text-steel">
            {formatActivityTimestamp(item.createdAt)}
          </Text>
        </View>

        {stageDetail ? (
          <Text className="mt-1 font-poppins text-[12px] font-medium text-mist">
            {stageDetail}
          </Text>
        ) : null}

        {item.note && item.type === 'note' ? (
          <View className="mt-2 rounded-2xl bg-surface-raised px-3 py-2.5">
            <Text className="font-pt-serif text-[13px] leading-[20px] text-mist">
              {item.note}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

type MetaRowProps = {
  icon: FeatherIconName;
  label: string;
  value: string;
  children?: ReactNode;
};

function MetaRow({ icon, label, value, children }: MetaRowProps) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-9 w-9 items-center justify-center rounded-full bg-surface-raised">
        <Feather name={icon} size={15} color={COLORS.steel} />
      </View>
      <View className="flex-1">
        <Text className="font-poppins text-[9.5px] font-semibold uppercase tracking-[1.2px] text-steel">
          {label}
        </Text>
        <Text className="mt-0.5 font-poppins text-[12.5px] font-medium leading-[18px] text-mist">
          {value}
        </Text>
        {children}
      </View>
    </View>
  );
}

type ActivityPanelProps = {
  applicationId: string | null;
  refreshToken: number;
};

function activityErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Could not load this applicant’s activity.';
}

function ApplicantActivityPanel({
  applicationId,
  refreshToken,
}: ActivityPanelProps) {
  const { getApplicationActivity, addApplicationNote } = useWorkspace();
  const [activity, setActivity] = useState<ApplicationActivity[]>([]);
  const [activityLoading, setActivityLoading] = useState(
    Boolean(applicationId),
  );
  const [activityError, setActivityError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSuccess, setNoteSuccess] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);

  useEffect(() => {
    if (!applicationId) return;

    let active = true;

    void (async () => {
      try {
        const records = await getApplicationActivity(applicationId);
        if (!active) return;
        setActivity(Array.isArray(records) ? records : []);
        setActivityError(null);
      } catch (error: unknown) {
        if (!active) return;
        setActivityError(activityErrorMessage(error));
      } finally {
        if (active) setActivityLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [applicationId, getApplicationActivity, refreshToken]);

  const retry = async () => {
    if (!applicationId) return;

    setActivityLoading(true);
    setActivityError(null);

    try {
      const records = await getApplicationActivity(applicationId);
      setActivity(Array.isArray(records) ? records : []);
      setActivityError(null);
    } catch (error: unknown) {
      setActivityError(activityErrorMessage(error));
    } finally {
      setActivityLoading(false);
    }
  };

  const submitNote = async () => {
    if (!applicationId) return;

    const body = note.trim();

    if (!body) {
      setNoteError('Write a note before saving.');
      setNoteSuccess(false);
      return;
    }

    setSubmittingNote(true);
    setNoteError(null);
    setNoteSuccess(false);

    try {
      const created = await addApplicationNote(applicationId, body);
      setActivity((current) => [created, ...current]);
      setNote('');
      setNoteSuccess(true);
    } catch (error) {
      setNoteError(
        error instanceof Error ? error.message : 'Could not save this note.',
      );
    } finally {
      setSubmittingNote(false);
    }
  };

  const isNoteEmpty = note.trim().length === 0;
  const isNoteDisabled = submittingNote || isNoteEmpty;
  const noteActionIsDark = submittingNote || !isNoteEmpty;

  return (
    <View className="mt-5">
      <View className="flex-row items-end justify-between gap-2">
        <View className="flex-1">
          <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
            Activity
          </Text>
          <Text className="mt-1 font-pt-serif text-[12px] leading-[18px] text-steel">
            Every stage change and note, newest first.
          </Text>
        </View>

        {!activityLoading && !activityError ? (
          <View className="h-6 min-w-6 items-center justify-center rounded-full bg-surface-raised px-2">
            <Text className="font-poppins text-[10px] font-semibold text-mist">
              {activity.length}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Internal note composer */}
      <View className="mt-3 rounded-[18px] border border-outline bg-surface p-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <View className="flex-row items-center gap-2">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-lime/50">
                <Feather name="edit-3" size={14} color={COLORS.limeDark} />
              </View>
              <Text className="font-poppins text-[12.5px] font-semibold text-mist">
                Internal note
              </Text>
            </View>
            <Text className="mt-1.5 font-poppins text-[10.5px] leading-[16px] text-steel">
              Only your team can see this. Never shown to applicants.
            </Text>
          </View>

          <Pressable
            onPress={submitNote}
            disabled={isNoteDisabled}
            accessibilityRole="button"
            accessibilityLabel="Save internal note"
            accessibilityState={{
              disabled: isNoteDisabled,
              busy: submittingNote,
            }}
            className={`will-change-pressable h-9 shrink-0 flex-row items-center gap-1.5 rounded-full px-3.5 ${
              noteActionIsDark ? 'bg-electric' : 'bg-surface-raised'
            } ${isNoteDisabled ? '' : 'active:opacity-80'}`}>
            {submittingNote ? (
              <ActivityIndicator size="small" color={COLORS.mist} />
            ) : (
              <Feather
                name="plus"
                size={13}
                color={isNoteEmpty ? COLORS.steel : '#ffffff'}
              />
            )}
            <Text
              className={`font-poppins text-[11px] font-semibold ${
                noteActionIsDark ? 'text-white' : 'text-muted'
              }`}>
              {submittingNote ? 'Saving' : 'Save'}
            </Text>
          </Pressable>
        </View>

        <TextInput
          value={note}
          onChangeText={(value) => {
            setNote(value);
            if (noteError) setNoteError(null);
            if (noteSuccess) setNoteSuccess(false);
          }}
          placeholder="What should the team remember?"
          placeholderTextColor="#a3aab3"
          multiline
          maxLength={2000}
          accessibilityLabel="Internal note"
          textAlignVertical="top"
          className="mt-3 min-h-[88px] rounded-2xl border border-outline bg-surface-raised px-3.5 py-3 font-poppins text-[13px] leading-[20px] text-mist"
        />

        <View className="mt-1.5 flex-row items-start justify-between gap-2">
          <View className="flex-1">
            {noteError ? (
              <Text className="font-poppins text-[11px] leading-[16px] text-[#ffb4ab]">
                {noteError}
              </Text>
            ) : null}

            {noteSuccess ? (
              <View className="flex-row items-center gap-1.5">
                <Feather
                  name="check-circle"
                  size={13}
                  color={COLORS.lime}
                />
                <Text className="font-poppins text-[11px] font-medium text-lime">
                  Note added to the timeline.
                </Text>
              </View>
            ) : null}
          </View>

          <Text className="font-poppins text-[10px] text-steel">
            {note.length}/2000
          </Text>
        </View>
      </View>

      {/* Timeline */}
      <View className="mt-3 rounded-[18px] border border-outline bg-surface p-4">
        {activityLoading ? (
          <View className="flex-row items-center gap-2 py-1">
            <ActivityIndicator size="small" color={COLORS.electricLight} />
            <Text className="font-poppins text-[12px] text-steel">
              Loading activity…
            </Text>
          </View>
        ) : activityError ? (
          <View className="rounded-2xl border border-[#5a2a31] bg-[#3a2024] px-4 py-3">
            <Text className="font-poppins text-[11.5px] leading-[17px] text-[#ffb4ab]">
              {activityError}
            </Text>
            <Pressable
              onPress={retry}
              accessibilityRole="button"
              accessibilityLabel="Retry loading activity"
              className="mt-2 self-start rounded-full bg-surface-raised px-3 py-1.5 active:opacity-70">
              <Text className="font-poppins text-[11px] font-semibold text-mist">
                Try again
              </Text>
            </Pressable>
          </View>
        ) : activity.length === 0 ? (
          <View className="items-center rounded-2xl border border-dashed border-outline bg-surface-raised px-4 py-6">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-surface">
              <Feather name="activity" size={16} color={COLORS.steel} />
            </View>
            <Text className="mt-2 font-poppins text-[12.5px] font-semibold text-mist">
              No activity yet
            </Text>
            <Text className="mt-1 max-w-[260px] text-center font-pt-serif text-[12px] leading-[18px] text-steel">
              Stage changes and internal notes will appear here as the team
              works on this application.
            </Text>
          </View>
        ) : (
          <View>
            {activity.map((item, index) => (
              <ActivityItem
                key={item?.id ?? `activity-${index}`}
                item={item}
                isLast={index === activity.length - 1}
              />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

function submissionErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Could not load this application.';
}

function MediaAttachmentTile({
  item,
  onPress,
}: {
  item: ApplicantMediaItem;
  onPress: () => void;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.kind} attachment: ${item.fileName}`}
      className="w-[104px] overflow-hidden rounded-2xl border border-outline bg-surface active:opacity-80">
      <View className="h-[104px] w-full items-center justify-center bg-carbon">
        {item.kind === 'image' ? (
          failed ? (
            <Feather name="alert-circle" size={22} color={COLORS.mist} />
          ) : (
            <Image
              source={{ uri: item.uri }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={120}
              onError={() => setFailed(true)}
            />
          )
        ) : (
          <View className="h-9 w-9 items-center justify-center rounded-full bg-white/10">
            <Feather name="play" size={15} color={COLORS.lime} />
          </View>
        )}
      </View>

      <View className="px-2 py-1.5">
        <Text
          numberOfLines={1}
          className="font-poppins text-[9.5px] font-medium text-mist">
          {item.fileName}
        </Text>
      </View>
    </Pressable>
  );
}

function ApplicationFieldRow({
  field,
  mediaItems,
  onOpenMedia,
}: {
  field: ApplicationSubmissionField;
  mediaItems: ApplicantMediaItem[];
  onOpenMedia: (index: number) => void;
}) {
  const hasFiles = field.documents.length > 0;
  const isAnswered = field.answer !== null || hasFiles;
  const missingRequired = field.required && !isAnswered;
  const emptyLabel =
    field.type === 'file_upload' ? 'No file uploaded.' : 'Not answered.';
  const missingLabel =
    field.type === 'file_upload'
      ? 'Required — no file uploaded.'
      : 'Required — not answered on this submission.';

  const mediaById = new Map(mediaItems.map((item) => [item.id, item]));
  const documentMedia = field.documents
    .map((document) => mediaById.get(document.id))
    .filter((item): item is ApplicantMediaItem => item !== undefined);
  const documentFiles = field.documents.filter(
    (document) => !mediaById.has(document.id),
  );

  return (
    <View className="rounded-2xl bg-surface-raised p-3">
      <View className="flex-row items-start justify-between gap-2">
        <Text className="flex-1 font-poppins text-[11.5px] font-semibold leading-[17px] text-mist">
          {field.label}
        </Text>

        {field.required ? (
          <Text
            className={`font-poppins text-[9px] font-semibold uppercase tracking-[0.8px] ${
              missingRequired ? 'text-[#ffb4ab]' : 'text-muted'
            }`}>
            Required
          </Text>
        ) : null}
      </View>

      {field.description ? (
        <Text className="mt-0.5 font-pt-serif text-[11px] leading-[16px] text-muted">
          {field.description}
        </Text>
      ) : null}

      <ApplicationAnswer field={field} />

      {documentMedia.length > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-2">
          {documentMedia.map((item, index) => (
            <MediaAttachmentTile
              key={item.id}
              item={item}
              onPress={() => onOpenMedia(index)}
            />
          ))}
        </View>
      ) : null}

      {documentFiles.map((document) => (
        <View
          key={document.id}
          className="mt-2 flex-row items-center gap-2 rounded-xl border border-outline bg-surface px-2.5 py-2">
          <Feather name="file-text" size={13} color={COLORS.steel} />
          <Text
            numberOfLines={1}
            className="flex-1 font-poppins text-[11.5px] font-medium text-mist">
            {document.fileName}
          </Text>
          {formatFileSize(document.fileSize) ? (
            <Text className="font-poppins text-[10px] text-muted">
              {formatFileSize(document.fileSize)}
            </Text>
          ) : null}
        </View>
      ))}

      {!isAnswered ? (
        <Text
          className={`mt-1.5 font-pt-serif text-[12px] italic leading-[18px] ${
            missingRequired ? 'text-[#ffb4ab]' : 'text-muted'
          }`}>
          {missingRequired ? missingLabel : emptyLabel}
        </Text>
      ) : null}
    </View>
  );
}

function ApplicationSubmissionPanel({
  applicationId,
}: {
  applicationId: string | null;
}) {
  const { getApplicationSubmission } = useWorkspace();
  const [submission, setSubmission] =
    useState<ApplicationSubmission | null>(null);
  const [loading, setLoading] = useState(Boolean(applicationId));
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [viewer, setViewer] = useState<{
    fieldId: string;
    index: number;
  } | null>(null);

  useEffect(() => {
    if (!applicationId) return;

    let active = true;

    getApplicationSubmission(applicationId)
      .then((result) => {
        if (!active) return;
        setSubmission(result);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(submissionErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applicationId, getApplicationSubmission, reloadKey]);

  const sections = useMemo(() => submission?.sections ?? [], [submission]);

  const mediaByFieldId = useMemo(() => {
    const map = new Map<string, ApplicantMediaItem[]>();

    for (const section of sections) {
      for (const field of section.fields) {
        const items = mediaItemsForField(field);

        if (items.length > 0) map.set(field.id, items);
      }
    }

    return map;
  }, [sections]);

  if (!applicationId) return null;

  const retry = () => {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  };

  const hasSections = sections.length > 0;
  const totalFields = sections.reduce(
    (total, section) => total + section.fields.length,
    0,
  );
  const viewerItems = viewer
    ? (mediaByFieldId.get(viewer.fieldId) ?? EMPTY_MEDIA_ITEMS)
    : EMPTY_MEDIA_ITEMS;

  return (
    <View className="mt-4">
      <View className="rounded-[18px] border border-outline bg-surface p-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <View className="flex-row items-center gap-2">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-lime/50">
                <Feather
                  name="file-text"
                  size={14}
                  color={COLORS.limeDark}
                />
              </View>
              <Text className="font-poppins text-[12.5px] font-semibold text-mist">
                Submitted answers
              </Text>
            </View>
            <Text className="mt-1.5 font-poppins text-[10.5px] leading-[16px] text-steel">
              Every question on the form, exactly as the candidate answered it.
            </Text>
          </View>

          {submission ? (
            <View className="h-7 min-w-7 items-center justify-center rounded-full bg-carbon px-2">
              <Text className="font-poppins text-[10px] font-semibold text-mist">
                {submission.answeredCount}
              </Text>
            </View>
          ) : null}
        </View>

        {submission ? (
          <View className="mt-3 flex-row flex-wrap items-center gap-1.5">
            <View className="rounded-full bg-surface-raised px-2.5 py-1">
              <Text className="font-poppins text-[10px] font-medium text-steel">
                {submission.answeredCount} of {totalFields} answered
              </Text>
            </View>

            {submission.formVersionNumber ? (
              <View className="rounded-full bg-surface-raised px-2.5 py-1">
                <Text className="font-poppins text-[10px] font-medium text-steel">
                  Form v{submission.formVersionNumber}
                </Text>
              </View>
            ) : null}

            {submission.requiredMissingCount > 0 ? (
              <View className="flex-row items-center gap-1.5 rounded-full bg-[#3a2024] px-2.5 py-1">
                <Feather
                  name="alert-triangle"
                  size={10}
                  color="#ffb4ab"
                />
                <Text className="font-poppins text-[10px] font-semibold text-[#ffb4ab]">
                  {submission.requiredMissingCount} required missing
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {loading ? (
          <View className="mt-3 flex-row items-center gap-2">
            <ActivityIndicator size="small" color={COLORS.electricLight} />
            <Text className="font-poppins text-[12px] text-muted">
              Loading application…
            </Text>
          </View>
        ) : error ? (
          <View className="mt-3 rounded-2xl border border-[#5a2a31] bg-[#3a2024] px-4 py-3">
            <Text className="font-poppins text-[11.5px] leading-[17px] text-[#ffb4ab]">
              {error}
            </Text>
            <Pressable
              onPress={retry}
              accessibilityRole="button"
              accessibilityLabel="Retry loading application answers"
              className="mt-2 self-start rounded-full bg-surface-raised px-3 py-1.5 active:opacity-70">
              <Text className="font-poppins text-[11px] font-semibold text-mist">
                Try again
              </Text>
            </Pressable>
          </View>
        ) : !hasSections ? (
          <View className="mt-3 rounded-2xl border border-dashed border-outline bg-surface-raised px-4 py-5">
            <Text className="text-center font-pt-serif text-[12px] leading-[18px] text-muted">
              This application has no recorded answers.
            </Text>
          </View>
        ) : null}
      </View>

      {!loading && !error && hasSections
        ? sections.map((section) => (
            <View
              key={section.id}
              className="mt-2.5 rounded-[18px] border border-outline bg-surface p-4">
              <Text className="font-poppins text-[9.5px] font-semibold uppercase tracking-[1.4px] text-steel">
                {section.title}
              </Text>

              {section.description ? (
                <Text className="mt-1 font-pt-serif text-[11.5px] leading-[17px] text-steel">
                  {section.description}
                </Text>
              ) : null}

              <View className="mt-2.5 gap-2">
                {section.fields.map((field) => (
                  <ApplicationFieldRow
                    key={field.id}
                    field={field}
                    mediaItems={
                      mediaByFieldId.get(field.id) ?? EMPTY_MEDIA_ITEMS
                    }
                    onOpenMedia={(index) =>
                      setViewer({ fieldId: field.id, index })
                    }
                  />
                ))}
              </View>
            </View>
          ))
        : null}

      {viewer && viewerItems.length > 0 ? (
        <ApplicantMediaViewer
          items={viewerItems}
          initialIndex={viewer.index}
          onClose={() => setViewer(null)}
        />
      ) : null}
    </View>
  );
}

type Props = {
  applicant: Applicant | null;
  vacancyTitle: string;
  onClose: () => void;
  onStageChange: (stage: ApplicantStage) => void | Promise<void>;
  pipelineStages?: PipelineStage[];
  onPipelineStageChange?: (stage: PipelineStage) => void | Promise<void>;
};

export function ApplicantDetailModal({
  applicant,
  vacancyTitle,
  onClose,
  onStageChange,
  pipelineStages,
  onPipelineStageChange,
}: Props) {
  const insets = useSafeAreaInsets();
  const currentPipelineStage = pipelineStages?.find(
    (stage) => stage.id === applicant?.pipelineStageId,
  );
  const applicationId = applicant?.applicationId ?? null;
  const [activityRefreshToken, setActivityRefreshToken] = useState(0);
  const [stageUpdating, setStageUpdating] = useState(false);
  const stageUpdatingRef = useRef(false);

  const beginStageUpdate = () => {
    if (stageUpdatingRef.current) return false;

    stageUpdatingRef.current = true;
    setStageUpdating(true);
    return true;
  };

  const endStageUpdate = () => {
    stageUpdatingRef.current = false;
    setStageUpdating(false);
  };

  const handleStageChange = async (stage: ApplicantStage) => {
    if (!beginStageUpdate()) return;

    try {
      await onStageChange(stage);
      setActivityRefreshToken((token) => token + 1);
    } catch (error) {
      Alert.alert(
        'Could not update stage',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      endStageUpdate();
    }
  };

  const handlePipelineStageChange = async (stage: PipelineStage) => {
    if (!onPipelineStageChange) return;
    if (!beginStageUpdate()) return;

    try {
      await onPipelineStageChange(stage);
      setActivityRefreshToken((token) => token + 1);
    } catch (error) {
      Alert.alert(
        'Could not update stage',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      endStageUpdate();
    }
  };

  const experienceLabel = applicant
    ? `${applicant.experienceYears} ${
        applicant.experienceYears === 1 ? 'year' : 'years'
      }`
    : '';

  return (
    <Modal
      visible={Boolean(applicant)}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-carbon/40">
        <Pressable
          onPress={onClose}
          accessible={false}
          className="absolute inset-0"
        />

        <View
          className="max-h-[95%] w-full max-w-[460px] self-center rounded-t-[24px] border-t border-outline bg-carbon px-5 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 12 }}>
          <View className="mx-auto h-1.5 w-10 rounded-full bg-white/25" />

          {applicant ? (
            <>
              <View className="mt-4 flex-row items-center justify-between gap-3">
                <View className="flex-1">
                  <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.8px] text-steel">
                    Applicant
                  </Text>
                  <Text className="mt-0.5 font-poppins text-[15px] font-semibold text-mist">
                    Profile & application
                  </Text>
                </View>

                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close applicant"
                  hitSlop={8}
                  className="h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-outline bg-surface active:opacity-70">
                  <Feather name="x" size={18} color="#eef0f2" />
                </Pressable>
              </View>

              <ScrollView
                automaticallyAdjustKeyboardInsets
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                style={{ flexShrink: 1 }}
                contentContainerStyle={{ paddingBottom: 24 }}>
                {/* Hero */}
                <View className="mt-4 overflow-hidden rounded-xl border border-outline bg-surface p-4">
                  <View className="flex-row items-start gap-3">
                    <Avatar name={applicant.name} size={48} />

                    <View className="flex-1">
                      <Text
                        accessibilityRole="header"
                        numberOfLines={2}
                        maxFontSizeMultiplier={1.2}
                        className="font-poppins text-[18px] font-bold leading-[24px] tracking-[-0.4px] text-mist">
                        {applicant.name}
                      </Text>
                      <Text
                        numberOfLines={2}
                        maxFontSizeMultiplier={1.2}
                        className="mt-0.5 font-pt-serif text-[12px] leading-[18px] text-mist/70">
                        {applicant.headline}
                      </Text>
                      <View className="mt-2.5 flex-row">
                        <View className="self-start">
                          <StatusPill
                            tone={
                              currentPipelineStage
                                ? toneForPipelineStage(
                                    currentPipelineStage.kind,
                                  )
                                : applicant.stage
                            }
                            label={currentPipelineStage?.name}
                          />
                        </View>
                      </View>
                    </View>
                  </View>

                  <View className="mt-4 flex-row border-t border-outline pt-3">
                    <View className="flex-1 pr-3">
                      <View className="flex-row items-center gap-1.5">
                        <Feather name="map-pin" size={11} color={COLORS.lime} />
                        <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1px] text-steel">
                          Location
                        </Text>
                      </View>
                      <Text
                        numberOfLines={1}
                        className="mt-1 font-poppins text-[11px] font-medium text-mist">
                        {applicant.location || 'Not provided'}
                      </Text>
                    </View>
                    <View className="w-px bg-outline" />
                    <View className="flex-1 pl-3">
                      <View className="flex-row items-center gap-1.5">
                        <Feather name="award" size={11} color={COLORS.lime} />
                        <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1px] text-steel">
                          Experience
                        </Text>
                      </View>
                      <Text className="mt-1 font-poppins text-[11px] font-medium text-mist">
                        {experienceLabel}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Key details */}
                <View className="mt-3 rounded-xl border border-outline bg-surface p-4">
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
                      Application summary
                    </Text>
                    <Text className="font-poppins text-[10px] font-medium text-steel">
                      {formatRelativeDate(applicant.appliedAt)}
                    </Text>
                  </View>

                  <View className="mt-3">
                    <MetaRow
                      icon="briefcase"
                      label="Role"
                      value={vacancyTitle}
                    />

                    <View className="my-3 h-px bg-outline" />

                    <MetaRow
                      icon="mail"
                      label="Email"
                      value={applicant.email}>
                      <SubmittedAnswerActions
                        type="email"
                        value={applicant.email}
                      />
                    </MetaRow>
                  </View>
                </View>

                <ApplicationSubmissionPanel
                  key={applicationId ?? 'no-application'}
                  applicationId={applicationId}
                />

                {/* Skills */}
                <View className="mt-4">
                  <View className="flex-row items-center gap-2">
                    <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
                      Skills
                    </Text>
                    <View className="h-5 min-w-5 items-center justify-center rounded-full bg-surface-raised px-1.5">
                      <Text className="font-poppins text-[10px] font-semibold text-mist">
                        {applicant.skills.length}
                      </Text>
                    </View>
                  </View>

                  <View className="mt-2 flex-row flex-wrap gap-2">
                    {applicant.skills.map((skill) => (
                      <View
                        key={skill}
                        className="rounded-full border border-outline bg-surface-raised px-3 py-1.5">
                        <Text className="font-poppins text-[11px] font-medium text-mist">
                          {skill}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Their words */}
                <View className="mt-3 rounded-[18px] border border-outline bg-surface p-4">
                  <View className="flex-row items-center gap-2">
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-lime/50">
                      <Feather
                        name="message-circle"
                        size={14}
                        color={COLORS.limeDark}
                      />
                    </View>
                    <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
                      Candidate statement
                    </Text>
                  </View>

                  <Text className="mt-3 font-pt-serif text-[14px] italic leading-[23px] text-mist">
                    {applicant.note
                      ? `“${applicant.note}”`
                      : 'The candidate did not add a statement.'}
                  </Text>
                </View>

                {/* Stage controls */}
                {pipelineStages &&
                pipelineStages.length > 0 &&
                onPipelineStageChange ? (
                  <View className="mt-5">
                    <View className="flex-row items-end justify-between gap-2">
                      <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
                        Move to stage
                      </Text>
                      <Text className="font-poppins text-[10px] text-steel">
                        Timeline updates automatically
                      </Text>
                    </View>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 8, paddingTop: 10 }}>
                      {pipelineStages.map((stage) => {
                        const isActive =
                          stage.id === applicant.pipelineStageId;

                        return (
                          <Pressable
                            key={stage.id}
                            onPress={() => {
                              if (!isActive) {
                                handlePipelineStageChange(stage);
                              }
                            }}
                            disabled={isActive || stageUpdating}
                            accessibilityRole="button"
                            accessibilityState={{
                              selected: isActive,
                              disabled: isActive || stageUpdating,
                            }}
                            accessibilityLabel={
                              isActive
                                ? `${stage.name}, current stage`
                                : `Move to ${stage.name}`
                            }
                            className={
                              isActive
                              ? 'h-10 flex-row items-center gap-1.5 rounded-full bg-electric px-4'
                              : `h-10 flex-row items-center rounded-full border border-outline bg-surface-raised px-4 ${
                                    stageUpdating
                                      ? 'opacity-60'
                                      : 'active:opacity-70'
                                  }`
                            }>
                            {isActive ? (
                              <Feather
                                name="check"
                                size={12}
                                color={COLORS.lime}
                              />
                            ) : null}
                            <Text
                              className={
                                isActive
                                  ? 'font-poppins text-[11.5px] font-semibold text-mist'
                                  : 'font-poppins text-[11.5px] font-medium text-mist'
                              }>
                              {stage.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : (
                  <View className="mt-5">
                    <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
                      Next step
                    </Text>
                    <Text className="mt-1 font-pt-serif text-[12px] leading-[18px] text-steel">
                      Changes are recorded in the activity timeline.
                    </Text>

                    {applicant.stage !== 'shortlisted' ? (
                      <Pressable
                        onPress={() => handleStageChange('shortlisted')}
                        disabled={stageUpdating}
                        accessibilityRole="button"
                        accessibilityLabel="Shortlist candidate"
                        accessibilityState={{
                          disabled: stageUpdating,
                          busy: stageUpdating,
                        }}
                        className={`mt-3 h-[52px] flex-row items-center justify-center gap-2 rounded-full bg-electric ${
                          stageUpdating ? 'opacity-60' : 'active:opacity-90'
                        }`}>
                        <Feather name="star" size={16} color="#ffffff" />
                        <Text className="font-poppins text-[14px] font-semibold text-mist">
                          Shortlist candidate
                        </Text>
                      </Pressable>
                    ) : (
                      <View className="mt-3 flex-row items-center gap-2 rounded-2xl bg-lime/50 px-4 py-3">
                        <Feather
                          name="check-circle"
                          size={16}
                          color={COLORS.limeDark}
                        />
                          <Text className="flex-1 font-poppins text-[12px] font-semibold text-carbon">
                          Shortlisted — ready for the next conversation.
                        </Text>
                      </View>
                    )}

                    <View className="mt-2 flex-row gap-2">
                      {applicant.stage !== 'reviewing' ? (
                        <Pressable
                          onPress={() => handleStageChange('reviewing')}
                          disabled={stageUpdating}
                          accessibilityRole="button"
                          accessibilityLabel="Move to review"
                          accessibilityState={{ disabled: stageUpdating }}
                          className={`will-change-pressable h-12 flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-outline bg-surface-raised ${
                            stageUpdating ? 'opacity-60' : 'active:opacity-70'
                          }`}>
                          <Feather
                            name="eye"
                            size={14}
                            color={COLORS.mist}
                          />
                          <Text className="font-poppins text-[12px] font-semibold text-mist">
                            Move to review
                          </Text>
                        </Pressable>
                      ) : null}

                      {applicant.stage !== 'rejected' ? (
                        <Pressable
                          onPress={() => handleStageChange('rejected')}
                          disabled={stageUpdating}
                          accessibilityRole="button"
                          accessibilityLabel="Reject applicant"
                          accessibilityState={{ disabled: stageUpdating }}
                          className={`h-12 flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-[#3a2024] ${
                            stageUpdating ? 'opacity-60' : 'active:opacity-70'
                          }`}>
                          <Feather name="x" size={14} color="#ffb4ab" />
                          <Text className="font-poppins text-[12px] font-semibold text-[#ffb4ab]">
                            Reject
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                )}

                <ApplicantActivityPanel
                  key={applicationId ?? 'no-application'}
                  applicationId={applicationId}
                  refreshToken={activityRefreshToken}
                />
              </ScrollView>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
