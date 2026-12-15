import Feather, { type FeatherIconName } from '@react-native-vector-icons/feather';
import { useState, type Ref } from 'react';
import type { TextInputInstance, TextInputProps } from 'react-native';
import { Pressable, Text, TextInput, View } from 'react-native';

type Props = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  isPassword?: boolean;
  icon?: FeatherIconName;
  inputRef?: Ref<TextInputInstance>;
} & Pick<
  TextInputProps,
  | 'placeholder'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'autoCorrect'
  | 'editable'
  | 'keyboardType'
  | 'maxLength'
  | 'onSubmitEditing'
  | 'returnKeyType'
  | 'submitBehavior'
  | 'textContentType'
>;

/**
 * Pill-shaped auth input with a leading icon. The placeholder doubles as the
 * visible label, while `label` keeps the field accessible to screen readers.
 */
export function TextField({
  label,
  value,
  onChangeText,
  error,
  isPassword = false,
  icon,
  inputRef,
  placeholder,
  ...inputProps
}: Props) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const borderClass = error
    ? 'border-[#c0262d]'
    : focused
      ? 'border-electric'
      : 'border-transparent';

  return (
    <View className="gap-2">
      <View
        className={`h-[56px] flex-row items-center rounded-[16px] border bg-surface px-5 ${borderClass}`}>
        {icon ? (
          <View className="mr-3">
            <Feather
              name={icon}
              size={18}
              color={focused ? '#8ca0ff' : '#a3aab3'}
            />
          </View>
        ) : null}

        <TextInput
          {...inputProps}
          ref={inputRef}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder ?? label}
          placeholderTextColor="#a3aab3"
          secureTextEntry={isPassword && !revealed}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor="#2547e8"
          cursorColor="#2547e8"
          underlineColorAndroid="transparent"
          textAlignVertical="center"
          className="h-[56px] flex-1 font-poppins text-[15px] text-mist"
        />

        {isPassword ? (
          <Pressable
            onPress={() => setRevealed((current) => !current)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={6}
            className="ml-2 h-10 w-10 items-center justify-center rounded-full active:opacity-60">
            <Feather
              name={revealed ? 'eye-off' : 'eye'}
              size={18}
              color="#a3aab3"
            />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text className="px-4 font-poppins text-[12px] leading-[18px] text-[#b42318]">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
