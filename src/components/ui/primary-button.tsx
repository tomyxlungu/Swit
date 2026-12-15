import { ActivityIndicator, Pressable, Text } from 'react-native';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
};

export function PrimaryButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
}: Props) {
  const isPrimary = variant === 'primary';
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={[
        'h-[56px] items-center justify-center rounded-[16px]',
        isPrimary ? 'bg-electric' : 'bg-transparent',
        isDisabled
          ? 'opacity-60'
          : isPrimary
            ? 'active:opacity-90'
            : 'active:opacity-70',
      ].join(' ')}>
      {loading ? (
        <ActivityIndicator color={isPrimary ? '#ffffff' : '#c6f04a'} />
      ) : (
        <Text
          className={
            isPrimary
              ? 'font-poppins text-[15px] font-semibold text-mist'
              : 'font-poppins text-[15px] font-semibold text-mist'
          }>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
