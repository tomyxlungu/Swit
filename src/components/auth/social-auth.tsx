import FontAwesome, {
    type FontAwesomeIconName,
} from '@react-native-vector-icons/fontawesome';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

type Provider = {
  id: string;
  label: string;
  icon: FontAwesomeIconName;
};

const PROVIDERS: Provider[] = [
  { id: 'facebook', label: 'Facebook', icon: 'facebook' },
  { id: 'apple', label: 'Apple', icon: 'apple' },
  { id: 'google', label: 'Google', icon: 'google' },
];

/**
 * Social sign-in placeholders. Swap the press handler for each provider's
 * OAuth flow once the backend is connected.
 */
export function SocialAuth() {
  const [notice, setNotice] = useState<string | null>(null);

  const handlePress = (provider: Provider) => {
    setNotice(
      `${provider.label} sign-in isn't connected yet. Use the form above for now.`,
    );
  };

  return (
    <View>
      <View className="mt-5 flex-row items-center justify-center gap-5">
        {PROVIDERS.map((provider) => (
          <Pressable
            key={provider.id}
            onPress={() => handlePress(provider)}
            accessibilityRole="button"
            accessibilityLabel={`Continue with ${provider.label}`}
            className="h-12 w-12 items-center justify-center rounded-full border border-outline bg-surface active:opacity-70">
            <FontAwesome name={provider.icon} size={20} color="#eef0f2" />
          </Pressable>
        ))}
      </View>

      {notice ? (
        <Text className="mt-4 text-center font-poppins text-[11px] leading-[16px] text-muted">
          {notice}
        </Text>
      ) : null}
    </View>
  );
}
