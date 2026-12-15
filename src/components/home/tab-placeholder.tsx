import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  title: string;
  description: string;
  icon: FeatherIconName;
};

/**
 * Lightweight tab screen used until each section gets its real content.
 */
export function TabPlaceholder({ title, description, icon }: Props) {
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <View className="flex-1 items-center justify-center bg-carbon px-6">
        <View className="w-full max-w-[460px] items-center">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-surface">
            <Feather name={icon} size={24} color="#eef0f2" />
          </View>

          <Text className="mt-5 font-poppins text-[28px] font-bold tracking-[-0.8px] text-mist">
            {title}
          </Text>

          <Text className="mt-2 max-w-[300px] text-center font-pt-serif text-[15px] leading-[24px] text-muted">
            {description}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
