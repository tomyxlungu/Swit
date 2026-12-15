import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import { Pressable, Text, View } from 'react-native';

type Props = {
  icon: FeatherIconName;
  title: string;
  description: string;
  actionLabel?: string;
  actionIcon?: FeatherIconName;
  onAction?: () => void;
};

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionIcon = 'plus',
  onAction,
}: Props) {
  return (
    <View className="items-center rounded-[26px] border border-outline bg-surface px-6 py-10">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-surface-raised">
        <Feather name={icon} size={20} color="#a3aab3" />
      </View>

      <Text className="mt-4 text-center font-poppins text-[16px] font-semibold text-mist">
        {title}
      </Text>

      <Text className="mt-1.5 max-w-[280px] text-center font-pt-serif text-[13px] leading-[20px] text-muted">
        {description}
      </Text>

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          className="mt-4 h-10 flex-row items-center gap-1.5 rounded-full bg-electric px-4 active:opacity-90">
          <Feather name={actionIcon} size={14} color="#eef0f2" />
          <Text className="font-poppins text-[12px] font-semibold text-mist">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
