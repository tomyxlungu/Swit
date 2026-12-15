import { ActivityIndicator, Text, View } from 'react-native';

type Props = {
  label?: string;
};

export function LoadingScreen({ label = 'Loading…' }: Props) {
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityLabel={label}
      className="flex-1 items-center justify-center bg-carbon px-6">
      <ActivityIndicator size="large" color="#2547e8" />
      <Text className="mt-4 text-center font-poppins text-[13px] font-medium text-muted">
        {label}
      </Text>
    </View>
  );
}
