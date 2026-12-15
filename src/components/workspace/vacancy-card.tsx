import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import { Alert, Pressable, Text, View } from 'react-native';

import {
    VACANCY_STATUS_LABELS,
    formatRelativeDate,
    type Vacancy,
} from '@/constants/workspace';

import { StatusPill } from './status-pill';

type ActionTone = 'default' | 'danger';

type ActionProps = {
  icon: FeatherIconName;
  label: string;
  onPress: () => void;
  tone?: ActionTone;
};

function CardAction({ icon, label, onPress, tone = 'default' }: ActionProps) {
  const isDanger = tone === 'danger';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`h-9 flex-row items-center gap-1.5 rounded-full px-3 active:opacity-70 ${
        isDanger ? 'bg-[#3a2024]' : 'bg-surface-raised'
      }`}>
      <Feather
        name={icon}
        size={13}
        color={isDanger ? '#ffb4ab' : '#eef0f2'}
      />
      <Text
        className={`font-poppins text-[11px] font-semibold ${
        isDanger ? 'text-[#ffb4ab]' : 'text-mist'
        }`}>
        {label}
      </Text>
    </Pressable>
  );
}

type Props = {
  vacancy: Vacancy;
  applicantCount: number;
  onOpen: () => void;
  onEdit: () => void;
  onToggleStatus: () => void;
  onClose: () => void;
};

export function VacancyCard({
  vacancy,
  applicantCount,
  onOpen,
  onEdit,
  onToggleStatus,
  onClose,
}: Props) {
  const isDraft = vacancy.status === 'draft';
  const isOpen = vacancy.status === 'open';
  const isPaused = vacancy.status === 'paused';
  const isClosed = vacancy.status === 'closed';

  const toggleLabel = isDraft
    ? 'Publish'
    : isOpen
      ? 'Pause'
      : isPaused
        ? 'Resume'
        : 'Reopen';
  const toggleIcon: FeatherIconName = isDraft
    ? 'upload'
    : isOpen
      ? 'pause'
      : isPaused
        ? 'play'
        : 'rotate-ccw';

  const confirmClose = () => {
    Alert.alert(
      'Close this vacancy?',
      'It will stop accepting applications. You can reopen it later.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Close vacancy', style: 'destructive', onPress: onClose },
      ],
    );
  };

  return (
    <View className="rounded-[20px] border border-outline bg-surface p-5">
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Open ${vacancy.title}`}
        className="active:opacity-90">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="font-poppins text-[17px] font-semibold leading-[24px] text-mist">
            {vacancy.title}
          </Text>
          <Text className="mt-1 font-pt-serif text-[13px] text-muted">
            {vacancy.department} · {vacancy.location}
          </Text>
        </View>

        <StatusPill tone={vacancy.status} />
      </View>

      <View className="mt-3 flex-row flex-wrap items-center gap-3">
        <View className="flex-row items-center gap-1.5">
          <Feather name="users" size={13} color="#a3aab3" />
          <Text className="font-poppins text-[11px] font-medium text-muted">
            {applicantCount} {applicantCount === 1 ? 'applicant' : 'applicants'}
          </Text>
        </View>

        <View className="flex-row items-center gap-1.5">
          <Feather name="clock" size={13} color="#a3aab3" />
          <Text className="font-poppins text-[11px] font-medium text-muted">
            {vacancy.type}
          </Text>
        </View>

        <View className="flex-row items-center gap-1.5">
          <Feather name="calendar" size={13} color="#a3aab3" />
          <Text className="font-poppins text-[11px] font-medium text-muted">
            {isDraft ? 'Saved' : 'Posted'}{' '}
            {formatRelativeDate(vacancy.createdAt).toLowerCase()}
          </Text>
        </View>
      </View>

      {vacancy.description ? (
        <Text
          numberOfLines={2}
          className="mt-3 font-pt-serif text-[13px] leading-[20px] text-muted">
          {vacancy.description}
        </Text>
      ) : null}
      </Pressable>

      <View className="mt-4 flex-row flex-wrap gap-2">
        <CardAction icon="layout" label="Open" onPress={onOpen} />
        <CardAction icon="edit-2" label="Edit" onPress={onEdit} />
        <CardAction
          icon={toggleIcon}
          label={toggleLabel}
          onPress={onToggleStatus}
        />

        {!isClosed && !isDraft ? (
          <CardAction
            icon="x-circle"
            label="Close"
            tone="danger"
            onPress={confirmClose}
          />
        ) : null}

        {isClosed ? (
          <View className="h-9 justify-center px-1">
            <Text className="font-poppins text-[11px] font-medium text-steel">
              {VACANCY_STATUS_LABELS.closed} · no longer accepting applications
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
