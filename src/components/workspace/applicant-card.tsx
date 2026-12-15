import Feather from '@react-native-vector-icons/feather';
import { Pressable, Text, View } from 'react-native';

import {
    formatRelativeDate,
    type Applicant,
} from '@/constants/workspace';

import { Avatar } from './avatar';
import { StatusPill } from './status-pill';

type Props = {
  applicant: Applicant;
  vacancyTitle: string;
  onOpen: () => void;
  onShortlist: () => void;
};

export function ApplicantCard({
  applicant,
  vacancyTitle,
  onOpen,
  onShortlist,
}: Props) {
  const canShortlist =
    applicant.stage === 'new' || applicant.stage === 'reviewing';

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Review ${applicant.name}`}
      className="rounded-[18px] border border-outline bg-surface p-4 active:opacity-90">
      <View className="flex-row items-start gap-3">
        <Avatar name={applicant.name} />

        <View className="flex-1">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="flex-1 font-poppins text-[15px] font-semibold text-mist">
              {applicant.name}
            </Text>
            <StatusPill tone={applicant.stage} />
          </View>

          <Text
            numberOfLines={1}
            className="mt-0.5 font-pt-serif text-[12.5px] text-muted">
            {applicant.headline}
          </Text>

          <Text
            numberOfLines={1}
            className="mt-1.5 font-poppins text-[10.5px] font-medium text-muted">
            {vacancyTitle} · applied{' '}
            {formatRelativeDate(applicant.appliedAt).toLowerCase()}
          </Text>
        </View>
      </View>

      <View className="mt-3 flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row flex-wrap gap-1.5">
          {applicant.skills.slice(0, 3).map((skill) => (
            <View key={skill} className="rounded-full bg-surface-raised px-2.5 py-1">
              <Text className="font-poppins text-[10px] font-medium text-muted">
                {skill}
              </Text>
            </View>
          ))}
        </View>

        {canShortlist ? (
          <Pressable
            onPress={onShortlist}
            accessibilityRole="button"
            accessibilityLabel={`Shortlist ${applicant.name}`}
            hitSlop={4}
            className="h-8 flex-row items-center gap-1 rounded-full bg-carbon px-3 active:opacity-80">
            <Feather name="check" size={12} color="#c6f04a" />
            <Text className="font-poppins text-[10.5px] font-semibold text-mist">
              Shortlist
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}
