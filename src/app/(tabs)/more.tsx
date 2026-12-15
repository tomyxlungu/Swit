import Feather from '@react-native-vector-icons/feather';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';

import {
  Avatar,
  Screen,
  SettingsDivider,
  SettingsGroup,
  SettingsRow,
  SettingsSection,
} from '@/components/workspace';
import { initials } from '@/constants/workspace';
import { useAuth } from '@/context/auth';
import { useWorkspace } from '@/context/workspace';

const APP_VERSION = '1.0.0';

const tap = () => void Haptics.selectionAsync();

const comingSoon = (label: string, message: string) => {
  Alert.alert(label, message, [{ text: 'Got it' }]);
};

export default function MoreScreen() {
  const { user, signOut } = useAuth();
  const { company, plan, vacancies } = useWorkspace();
  const [signingOut, setSigningOut] = useState(false);

  const openRoles = vacancies.filter(
    (vacancy) => vacancy.status === 'open',
  ).length;
  const usage =
    plan.activeVacancyLimit > 0
      ? Math.min(openRoles / plan.activeVacancyLimit, 1)
      : 0;
  const usageLabel =
    plan.activeVacancyLimit > 0
      ? `${openRoles} of ${plan.activeVacancyLimit} active vacancies used`
      : `${openRoles} active ${openRoles === 1 ? 'vacancy' : 'vacancies'}`;

  const companyMeta =
    [company.industry, company.location].filter(Boolean).join(' · ') ||
    'Add your company details';

  const handleSignOut = async () => {
    if (signingOut) return;

    setSigningOut(true);
    try {
      await signOut();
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
    <Screen>
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text
            accessibilityRole="header"
            className="font-poppins text-[30px] font-bold leading-[38px] tracking-[-0.8px] text-mist">
            More
          </Text>
          <Text className="mt-1 font-pt-serif text-[14px] leading-[20px] text-muted">
            Manage your workspace and account.
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/account')}
          accessibilityRole="button"
          accessibilityLabel={`Open account and security for ${user?.name ?? 'your account'}`}
          className="h-11 w-11 items-center justify-center rounded-xl border border-outline bg-surface active:opacity-80">
          <Avatar name={user?.name ?? 'You'} size={34} />
        </Pressable>
      </View>

      <View className="mt-5 gap-3">
        <Pressable
          onPress={() => {
            tap();
            router.push('/company');
          }}
          accessibilityRole="button"
          accessibilityLabel={`${company.name}. ${usageLabel}. Open company profile`}
          className="rounded-2xl border border-outline bg-surface p-4 active:opacity-90">
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-lime">
              <Text className="font-poppins text-[14px] font-bold text-carbon">
                {initials(company.name)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.5px] text-muted">
                Company workspace
              </Text>
              <Text
                numberOfLines={1}
                className="mt-0.5 font-poppins text-[16px] font-semibold text-mist">
                {company.name}
              </Text>
              <Text
                numberOfLines={1}
                className="mt-0.5 font-pt-serif text-[11px] text-muted">
                {companyMeta}
              </Text>
            </View>
            <Feather name="arrow-up-right" size={17} color="#c6f04a" />
          </View>

          <View className="mt-4 flex-row items-center justify-between gap-3 border-t border-outline pt-3">
            <View className="flex-row items-center gap-2">
              <Feather name="briefcase" size={12} color="#a3aab3" />
              <Text className="font-poppins text-[10px] font-medium text-muted">
                Vacancy usage
              </Text>
            </View>
            <Text
              numberOfLines={1}
              className="font-poppins text-[10px] font-semibold text-mist">
              {usageLabel}
            </Text>
          </View>
          <View className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <View
              className="h-full rounded-full bg-lime"
              style={{ width: `${usage * 100}%` }}
            />
          </View>
        </Pressable>

        <Pressable
          onPress={() => {
            tap();
            router.push('/plans');
          }}
          accessibilityRole="button"
          accessibilityLabel={`${plan.name} plan. View plans and billing`}
          className="flex-row items-center gap-3 rounded-2xl border border-outline bg-surface-raised p-4 active:opacity-80">
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-electric">
            <Feather name="star" size={16} color="#ffffff" />
          </View>
          <View className="flex-1">
            <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.4px] text-muted">
              Current plan
            </Text>
            <Text className="mt-0.5 font-poppins text-[14px] font-semibold text-mist">
              {plan.name}
            </Text>
          </View>
          <Text className="font-poppins text-[11px] font-semibold text-[#b8c5ff]">
            Manage
          </Text>
          <Feather name="chevron-right" size={15} color="#a3aab3" />
        </Pressable>
      </View>

      <SettingsSection title="Workspace">
        <SettingsGroup>
          <SettingsRow
            icon="briefcase"
            label="Company profile"
            detail="Name, industry, contact and location"
            onPress={() => {
              tap();
              router.push('/company');
            }}
          />
          <SettingsDivider />
          <SettingsRow
            icon="users"
            label="Team members"
            detail="Invite people and assign roles"
            soon
            onPress={() => {
              tap();
              comingSoon(
                'Team members',
                'Invite employees, assign roles and manage permissions once shared workspaces arrive.',
              );
            }}
          />
          <SettingsDivider />
          <SettingsRow
            icon="credit-card"
            label="Plan & billing"
            detail="Subscription, usage and upgrade options"
            onPress={() => {
              tap();
              router.push('/plans');
            }}
          />
        </SettingsGroup>
      </SettingsSection>

      <SettingsSection title="Preferences">
        <SettingsGroup>
          <SettingsRow
            icon="bell"
            label="Notifications"
            detail="Application and recruitment alerts"
            onPress={() => {
              tap();
              router.push('/notifications');
            }}
          />
          <SettingsDivider />
          <SettingsRow
            icon="shield"
            label="Account & security"
            detail="Profile, email, password and sessions"
            onPress={() => {
              tap();
              router.push('/account');
            }}
          />
        </SettingsGroup>
      </SettingsSection>

      <SettingsSection title="Support">
        <SettingsGroup>
          <SettingsRow
            icon="help-circle"
            label="Help & support"
            detail="Guides, FAQs and contact support"
            soon
            onPress={() => {
              tap();
              comingSoon(
                'Help & support',
                'Guides, FAQs and direct support are on the way.',
              );
            }}
          />
          <SettingsDivider />
          <SettingsRow
            icon="message-square"
            label="Send feedback"
            detail="Report a problem or suggest an improvement"
            soon
            onPress={() => {
              tap();
              comingSoon(
                'Send feedback',
                'A feedback channel is on the way. Your input will help shape the next release.',
              );
            }}
          />
        </SettingsGroup>
      </SettingsSection>

      {__DEV__ ? (
        <SettingsSection title="Developer">
          <SettingsGroup>
            <SettingsRow
              icon="tool"
              label="Media viewer test"
              detail="Temporary image and video viewer checks"
              onPress={() => {
                tap();
                router.push('/dev-media-viewer');
              }}
            />
          </SettingsGroup>
        </SettingsSection>
      ) : null}

      <Pressable
        onPress={() => {
          tap();
          router.push('/about');
        }}
        accessibilityRole="button"
        accessibilityLabel="About Swit"
        className="mt-6 flex-row items-center gap-3 rounded-xl border border-outline bg-surface p-3.5 active:opacity-80">
        <View className="h-10 w-10 items-center justify-center rounded-[10px] bg-electric">
          <Text className="font-poppins text-[17px] font-bold text-white">S</Text>
        </View>

        <View className="flex-1">
          <Text className="font-poppins text-[14px] font-semibold text-mist">
            About Swit
          </Text>
          <Text className="mt-0.5 font-pt-serif text-[11.5px] text-muted">
            Version {APP_VERSION} · Terms · Privacy
          </Text>
        </View>

        <Feather name="chevron-right" size={16} color="#a3aab3" />
      </Pressable>

      <Pressable
        onPress={confirmSignOut}
        disabled={signingOut}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        accessibilityState={{ disabled: signingOut, busy: signingOut }}
        className={`mt-4 h-11 flex-row items-center justify-center gap-2 rounded-[10px] border border-[#5a2a31] bg-[#3a2024] ${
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
