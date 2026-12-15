import Feather from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';

import {
    Avatar,
    Screen,
    SettingsDivider,
    SettingsGroup,
    SettingsRow,
    SettingsScreenHeader,
    SettingsSection,
} from '@/components/workspace';
import { useAuth } from '@/context/auth';
import { useWorkspace } from '@/context/workspace';

export default function AccountScreen() {
  const { user, signOut } = useAuth();
  const { plan } = useWorkspace();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;

    setSigningOut(true);
    try {
      await signOut();
      router.replace('/login');
    } finally {
      setSigningOut(false);
    }
  };

  const confirmSignOut = () => {
    if (signingOut) return;

    Alert.alert(
      'Sign out of Swit?',
      'You can sign back in with your email and password.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: () => void handleSignOut(),
        },
      ],
    );
  };

  return (
    <Screen bottomPadding={48}>
      <SettingsScreenHeader
        eyebrow="Preferences"
        title="Account & security"
        subtitle="Your personal profile and the access behind this workspace."
      />

      <View className="mt-5 overflow-hidden rounded-[18px] border border-outline bg-surface p-4">
        <View className="flex-row items-center gap-3">
          <Avatar name={user?.name ?? 'Recruiter'} size={48} />

          <View className="flex-1">
            <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.4px] text-muted">
              Personal account
            </Text>
            <Text
              numberOfLines={1}
              className="mt-0.5 font-poppins text-[16px] font-semibold text-mist">
              {user?.name ?? 'Recruiter'}
            </Text>
            <Text
              numberOfLines={1}
              className="mt-0.5 font-pt-serif text-[11.5px] text-muted">
              {user?.email ?? 'you@company.com'}
            </Text>
          </View>
        </View>

        <View className="mt-4 flex-row items-center gap-2 rounded-xl bg-surface-raised p-3">
          <Feather name="shield" size={13} color="#c6f04a" />
          <Text className="flex-1 font-poppins text-[11px] font-medium text-mist">
            Administrator · {plan.name} plan
          </Text>
        </View>
      </View>

      <SettingsSection title="Personal details">
        <SettingsGroup>
          <SettingsRow
            icon="user"
            label="Name"
            detail={user?.name ?? 'Not set'}
          />
          <SettingsDivider />
          <SettingsRow
            icon="mail"
            label="Email"
            detail={user?.email ?? 'Not set'}
          />
          <SettingsDivider />
          <SettingsRow
            icon="shield"
            label="Workspace role"
            detail="Administrator · Full access"
          />
        </SettingsGroup>
      </SettingsSection>

      <SettingsSection title="Security">
        <SettingsGroup>
          <SettingsRow
            icon="lock"
            label="Password"
            detail="Password changes arrive with cloud accounts"
            soon
          />
          <SettingsDivider />
          <SettingsRow
            icon="smartphone"
            label="Active sessions"
            detail="This device · Active now"
          />
        </SettingsGroup>
      </SettingsSection>

      <View className="mt-5 flex-row items-start gap-2 rounded-xl border border-outline bg-surface p-3">
        <Feather name="info" size={14} color="#a3aab3" />
        <Text className="flex-1 font-pt-serif text-[11.5px] leading-[18px] text-muted">
          This account signs in locally on this device. Team accounts, cloud
          sync and profile editing are on the way.
        </Text>
      </View>

      <Pressable
        onPress={confirmSignOut}
        disabled={signingOut}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        accessibilityState={{ disabled: signingOut, busy: signingOut }}
        className={`mt-5 h-11 flex-row items-center justify-center gap-2 rounded-[10px] border border-[#5a2a31] bg-[#3a2024] ${
          signingOut ? 'opacity-70' : 'active:opacity-80'
        }`}>
        {signingOut ? (
          <ActivityIndicator size="small" color="#ffb4ab" />
        ) : (
          <Feather name="log-out" size={16} color="#ffb4ab" />
        )}
        <Text className="font-poppins text-[13px] font-semibold text-[#ffb4ab]">
          {signingOut ? 'Signing out…' : 'Sign out'}
        </Text>
      </Pressable>
    </Screen>
  );
}
