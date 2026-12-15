import { Pressable, View } from 'react-native';

type Props = {
  count: number;
  activeIndex: number;
  onSelect: (index: number) => void;
  disabled?: boolean;
};

export function PaginationDots({
  count,
  activeIndex,
  onSelect,
  disabled = false,
}: Props) {
  return (
    <View className="flex-row items-center justify-center">
      {Array.from({ length: count }, (_, index) => {
        const active = index === activeIndex;

        return (
          <Pressable
            key={index}
            onPress={() => onSelect(index)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`Go to step ${index + 1} of ${count}`}
            accessibilityState={{ selected: active, disabled }}
            className={`h-11 items-center justify-center px-1 ${
              disabled ? 'opacity-50' : 'active:opacity-60'
            }`}>
            <View
              className={
                active
                  ? 'h-1.5 w-7 rounded-full bg-lime'
                  : 'h-1.5 w-1.5 rounded-full bg-white/25'
              }
            />
          </Pressable>
        );
      })}
    </View>
  );
}
