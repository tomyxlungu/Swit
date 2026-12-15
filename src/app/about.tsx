import Feather from '@react-native-vector-icons/feather';
import { Alert, Text, View } from 'react-native';

import {
    Screen,
    SettingsDivider,
    SettingsGroup,
    SettingsRow,
    SettingsScreenHeader,
    SettingsSection,
} from '@/components/workspace';

const APP_VERSION = '1.0.0';

function showLegal(title: string) {
  Alert.alert(
    title,
    'This document is being prepared for launch. It will be available here before billing and team accounts go live.',
    [{ text: 'Got it' }],
  );
}

export default function AboutScreen() {
  return (
    <Screen bottomPadding={48}>
      <SettingsScreenHeader
        eyebrow="More"
        title="About Swit"
        subtitle="A calmer way to run hiring for a small team."
      />

      <View className="mt-5 overflow-hidden rounded-[18px] border border-outline bg-surface p-4">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-[10px] bg-electric">
            <Text className="font-poppins text-[18px] font-bold text-white">
              S
            </Text>
          </View>

          <View className="flex-1">
            <Text className="font-poppins text-[17px] font-bold tracking-[-0.3px] text-mist">
              Swit
            </Text>
            <Text className="mt-0.5 font-pt-serif text-[11px] text-muted">
              Hiring, without the noise.
            </Text>
          </View>

          <View className="rounded-md bg-surface-raised px-2.5 py-1">
            <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1px] text-mist/70">
              v{APP_VERSION}
            </Text>
          </View>
        </View>

        <Text className="mt-3 font-pt-serif text-[12px] leading-[19px] text-muted">
          One role, one application link, and every applicant in view. Swit keeps
          the hiring essentials together so a small team can make thoughtful
          decisions without spreadsheets or scattered inboxes.
        </Text>
      </View>

      <SettingsSection title="Product">
        <SettingsGroup>
          <SettingsRow
            icon="info"
            label="Version"
            detail={`Swit ${APP_VERSION}`}
          />
          <SettingsDivider />
          <SettingsRow
            icon="heart"
            label="Always free for applicants"
            detail="Applying, CVs and answers never cost a candidate anything"
          />
        </SettingsGroup>
      </SettingsSection>

      <SettingsSection title="Legal">
        <SettingsGroup>
          <SettingsRow
            icon="file-text"
            label="Terms of service"
            detail="The rules for using Swit"
            soon
            onPress={() => showLegal('Terms of service')}
          />
          <SettingsDivider />
          <SettingsRow
            icon="shield"
            label="Privacy policy"
            detail="How workspace and candidate data is handled"
            soon
            onPress={() => showLegal('Privacy policy')}
          />
        </SettingsGroup>
      </SettingsSection>

      <View className="mt-6 flex-row items-center justify-center gap-1.5">
        <Feather name="feather" size={12} color="#a3aab3" />
        <Text className="font-poppins text-[10px] font-medium uppercase tracking-[1.5px] text-steel">
          Built for small teams who hire with care
        </Text>
      </View>
    </Screen>
  );
}
