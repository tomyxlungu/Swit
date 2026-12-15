import Feather from '@react-native-vector-icons/feather';
import { Pressable, TextInput, View } from 'react-native';

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
};

export function SearchField({
  value,
  onChangeText,
  placeholder = 'Search',
}: Props) {
  return (
    <View className="h-12 flex-row items-center rounded-full border border-outline bg-surface px-4">
      <Feather name="search" size={17} color="#a3aab3" />

      <TextInput
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor="#a3aab3"
        selectionColor="#c6f04a"
        cursorColor="#eef0f2"
        autoCorrect={false}
        className="ml-3 h-12 flex-1 font-poppins text-[14px] text-mist"
      />

      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={8}
          className="h-8 w-8 items-center justify-center rounded-full active:opacity-60">
          <Feather name="x" size={15} color="#a3aab3" />
        </Pressable>
      ) : null}
    </View>
  );
}
