import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { Pressable, Text, View } from 'react-native';

type SettingsScreenHeaderProps = {
  eyebrow: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
};

/** Shared back header for the stack screens opened from More. */
export function SettingsScreenHeader({
  eyebrow,
  title,
  subtitle,
  onBack,
}: SettingsScreenHeaderProps) {
  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/more');
  };

  return (
    <View className="flex-row items-start gap-3">
      <Pressable
        onPress={onBack ?? goBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className="mt-1 h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-outline bg-surface active:opacity-70">
        <Feather name="arrow-left" size={18} color="#eef0f2" />
      </Pressable>

      <View className="flex-1 pt-0.5">
        <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.8px] text-muted">
          {eyebrow}
        </Text>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.2}
          className="mt-0.5 font-poppins text-[27px] font-bold leading-[35px] tracking-[-0.7px] text-mist">
          {title}
        </Text>

        {subtitle ? (
          <Text className="mt-1 font-pt-serif text-[13px] leading-[20px] text-muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function SettingsSection({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  return (
    <View className="mt-6">
      <Text className="font-poppins text-[14px] font-semibold text-mist">
        {title}
      </Text>
      {children}
    </View>
  );
}

export function SettingsGroup({ children }: PropsWithChildren) {
  return (
    <View className="mt-3 overflow-hidden rounded-[16px] border border-outline bg-surface">
      {children}
    </View>
  );
}

export function SettingsDivider() {
  return <View className="ml-16 h-px bg-outline" />;
}

type SettingsRowProps = {
  icon: FeatherIconName;
  label: string;
  detail?: string;
  soon?: boolean;
  onPress?: () => void;
};

export function SettingsRow({
  icon,
  label,
  detail,
  soon = false,
  onPress,
}: SettingsRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[label, detail, soon ? 'Coming soon' : null]
        .filter(Boolean)
        .join('. ')}
      className={`min-h-[64px] flex-row items-center gap-3 px-3.5 py-3 ${
        onPress ? 'active:bg-surface-raised' : ''
      }`}>
      <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-surface-raised">
        <Feather name={icon} size={15} color="#eef0f2" />
      </View>

      <View className="flex-1">
        <Text className="font-poppins text-[13.5px] font-medium text-mist">
          {label}
        </Text>
        {detail ? (
          <Text className="mt-0.5 font-pt-serif text-[11.5px] leading-[16px] text-muted">
            {detail}
          </Text>
        ) : null}
      </View>

      {soon ? (
        <View className="rounded-full bg-surface-raised px-2 py-1">
          <Text className="font-poppins text-[8.5px] font-semibold uppercase tracking-[1px] text-muted">
            Soon
          </Text>
        </View>
      ) : null}

      {onPress ? (
        <Feather name="chevron-right" size={16} color="#a3aab3" />
      ) : null}
    </Pressable>
  );
}
