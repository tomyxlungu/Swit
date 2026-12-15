import { Text, View } from 'react-native';

export function AuthDivider() {
  return (
    <View className="mt-6 flex-row items-center gap-4">
      <View className="h-[1px] flex-1 bg-outline" />
      <Text className="font-pt-serif text-[13px] text-muted">or</Text>
      <View className="h-[1px] flex-1 bg-outline" />
    </View>
  );
}
