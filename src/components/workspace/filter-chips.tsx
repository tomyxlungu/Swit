import { Pressable, ScrollView, Text } from 'react-native';

export type ChipOption = {
  key: string;
  label: string;
  count?: number;
};

type Props = {
  options: ChipOption[];
  value: string;
  onChange: (key: string) => void;
};

export function FilterChips({ options, value, onChange }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
      {options.map((option) => {
        const isActive = option.key === value;

        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={option.label}
            className={
              isActive
                ? 'h-11 flex-row items-center gap-1.5 rounded-full bg-electric px-4 active:opacity-90'
                : 'h-11 flex-row items-center gap-1.5 rounded-full border border-outline bg-surface px-4 active:opacity-70'
            }>
            <Text
              className={
                isActive
                  ? 'font-poppins text-[12px] font-semibold text-mist'
                  : 'font-poppins text-[12px] font-medium text-muted'
              }>
              {option.label}
            </Text>

            {typeof option.count === 'number' ? (
              <Text
                className={
                  isActive
                    ? 'font-poppins text-[11px] font-medium text-mist/60'
                    : 'font-poppins text-[11px] font-medium text-muted'
                }>
                {option.count}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
