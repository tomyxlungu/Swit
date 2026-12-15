import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import { Text, View } from 'react-native';

type Props = {
  icon: FeatherIconName;
  label: string;
  value: number;
  tint: string;
  color: string;
};

export function StatCard({ icon, label, value, tint, color }: Props) {
  return (
    <View className="flex-1 rounded-3xl border border-outline bg-surface p-4">
      <View
        style={{ backgroundColor: tint }}
        className="h-9 w-9 items-center justify-center rounded-full">
        <Feather name={icon} size={16} color={color} />
      </View>

      <Text className="mt-3 font-poppins text-[26px] font-bold leading-[30px] tracking-[-0.5px] text-mist">
        {value}
      </Text>

      <Text className="mt-0.5 font-poppins text-[10px] font-semibold uppercase tracking-[1.4px] text-muted">
        {label}
      </Text>
    </View>
  );
}
