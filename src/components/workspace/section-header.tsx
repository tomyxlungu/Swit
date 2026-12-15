import { Pressable, Text, View } from 'react-native';

type Props = {
  title: string;
  count?: number;
  actionLabel?: string;
  onAction?: () => void;
};

export function SectionHeader({ title, count, actionLabel, onAction }: Props) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-2">
        <Text className="font-poppins text-[16px] font-semibold text-mist">
          {title}
        </Text>

        {typeof count === 'number' && count > 0 ? (
          <View className="h-5 min-w-5 items-center justify-center rounded-full bg-surface-raised px-1.5">
            <Text className="font-poppins text-[10px] font-semibold text-mist">
              {count}
            </Text>
          </View>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
          className="active:opacity-60">
          <Text className="font-poppins text-[12px] font-semibold text-lime">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
