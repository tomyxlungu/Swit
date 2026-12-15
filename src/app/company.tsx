import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import * as Haptics from 'expo-haptics';
import { router, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import {
    ActivityIndicator,
    Alert,
    Platform,
    Pressable,
    Share,
    Text,
    TextInput,
    View,
    type TextInputInstance,
} from 'react-native';

import { TextField } from '@/components/ui';
import { Screen, SettingsScreenHeader } from '@/components/workspace';
import type { CandidateProfileField, FormFieldDefinition } from '@/constants/recruitment';
import { initials, type CompanyProfile } from '@/constants/workspace';
import { useWorkspace } from '@/context/workspace';
import {
    getCandidateProfileMappings,
    getVacancyFormVersion,
    saveCandidateProfileMappings,
} from '@/db';
import { DEMO_COMPANY_ID } from '@/db/constants';
// Icons need raw hex values. Keep in sync with tailwind.config.
const COLORS = {
  carbon: '#101114',
  lime: '#c6f04a',
  steel: '#a3aab3',
} as const;

function FieldLabel({
  children,
  required = false,
  hint,
}: PropsWithChildren<{ required?: boolean; hint?: string }>) {
  return (
    <View className="mb-2 ml-1 flex-row items-end justify-between gap-2">
      <View className="flex-row items-center gap-1">
        <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
          {children}
        </Text>
        {required ? (
          <Text className="font-poppins text-[10px] font-semibold text-[#b42318]">
            *
          </Text>
        ) : null}
      </View>

      {hint ? (
        <Text className="font-poppins text-[10px] text-steel">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

function SectionHeader({
  icon,
  title,
  detail,
}: {
  icon: FeatherIconName;
  title: string;
  detail: string;
}) {
  return (
    <View className="flex-row items-start gap-3">
      <View className="h-9 w-9 items-center justify-center rounded-[10px] bg-surface-raised">
        <Feather name={icon} size={15} color={COLORS.carbon} />
      </View>

      <View className="flex-1">
        <Text className="font-poppins text-[13px] font-semibold text-mist">
          {title}
        </Text>
        <Text className="mt-0.5 font-pt-serif text-[11.5px] leading-[17px] text-muted">
          {detail}
        </Text>
      </View>
    </View>
  );
}

function StoryField({
  label,
  value,
  onChangeText,
  placeholder,
  maxLength,
  hint,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  maxLength: number;
  hint: string;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View>
      <FieldLabel hint={hint}>{label}</FieldLabel>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={`${label}, optional`}
        placeholder={placeholder}
        placeholderTextColor={COLORS.steel}
        selectionColor="#2547e8"
        cursorColor="#2547e8"
        multiline
        maxLength={maxLength}
        textAlignVertical="top"
        className={`min-h-[110px] rounded-2xl border bg-surface-raised px-4 py-3 font-poppins text-[14px] leading-[22px] text-mist ${
          focused ? 'border-electric' : 'border-outline'
        }`}
      />

      <View className="mt-1.5 flex-row items-center justify-end px-1">
        <Text className="font-poppins text-[10px] text-muted">
          {value.length}/{maxLength}
        </Text>
      </View>
    </View>
  );
}

function CompanyPreview({
  name,
  industry,
  location,
  hiringLink,
}: {
  name: string;
  industry: string;
  location: string;
  hiringLink: string;
}) {
  const hasName = name.trim().length > 0;
  const hasIndustry = industry.trim().length > 0;
  const hasLocation = location.trim().length > 0;

  return (
    <View className="mt-2 overflow-hidden rounded-[18px] border border-outline bg-surface-raised p-4">

      <View className="flex-row items-center gap-3">
        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-lime">
          <Text className="font-poppins text-[16px] font-bold text-carbon">
            {hasName ? initials(name) : '—'}
          </Text>
        </View>

        <View className="flex-1">
          <Text
            numberOfLines={1}
            className={`font-poppins text-[17px] font-bold tracking-[-0.3px] ${
              hasName ? 'text-white' : 'text-white/40'
            }`}
          >
            {name.trim() || 'Untitled company'}
          </Text>

          <Text
            numberOfLines={1}
            className={`mt-0.5 font-pt-serif text-[11.5px] ${
              hasIndustry || hasLocation
                ? 'text-mist/70'
                : 'text-mist/40'
            }`}
          >
            {industry.trim() || 'Industry'} · {location.trim() || 'Location'}
          </Text>
        </View>
      </View>

      <View className="mt-3 flex-row items-center gap-2 rounded-[10px] bg-surface px-3 py-2">
        <Feather name="link" size={11} color={COLORS.lime} />

        <Text
          numberOfLines={1}
          className="flex-1 font-poppins text-[10.5px] font-medium text-mist"
        >
          {hiringLink.trim() || 'Your application link appears here'}
        </Text>
      </View>
    </View>
  );
}

const CANDIDATE_PROFILE_OPTIONS: {
  value: CandidateProfileField;
  label: string;
}[] = [
  { value: 'full_name', label: 'Full name' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'location', label: 'Location' },
  { value: 'headline', label: 'Headline' },
  { value: 'experience_years', label: 'Experience' },
  { value: 'skills', label: 'Skills' },
];

export default function CompanyProfileScreen() {
  const { company, vacancies, updateCompanyProfile } = useWorkspace();

  const nameInputRef = useRef<TextInputInstance>(null);

  const [name, setName] = useState(company.name);
  const [industry, setIndustry] = useState(company.industry);
  const [location, setLocation] = useState(company.location);
  const [website, setWebsite] = useState(company.website);
  const [hiringLink, setHiringLink] = useState(company.hiringLink);
  const [about, setAbout] = useState(company.about);
  const [vision, setVision] = useState(company.vision);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingMappings, setSavingMappings] = useState(false);
  const [discarded, setDiscarded] = useState(false);
  const [mappingFields, setMappingFields] = useState<FormFieldDefinition[]>([]);
  const [profileMappings, setProfileMappings] = useState<
    Record<string, CandidateProfileField>
  >({});
  const [mappingLoaded, setMappingLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    void Promise.all([
      getCandidateProfileMappings(DEMO_COMPANY_ID),
      Promise.all(vacancies.map((vacancy) => getVacancyFormVersion(vacancy.id))),
    ])
      .then(([mappings, versions]) => {
        if (!active) return;

        const uniqueFields = new Map<string, FormFieldDefinition>();
        for (const version of versions) {
          if (!version) continue;
          for (const section of version.definition.sections) {
            for (const field of section.fields) {
              uniqueFields.set(field.id, field);
            }
          }
        }

        setMappingFields(Array.from(uniqueFields.values()));
        setProfileMappings(
          Object.fromEntries(
            mappings.map((mapping) => [
              mapping.formFieldId,
              mapping.candidateField,
            ]),
          ),
        );
        setMappingLoaded(true);
      })
      .catch((error) => {
        console.warn('Could not load candidate profile mappings.', error);
        if (active) setMappingLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [vacancies]);

  const saveMappings = async () => {
    if (savingMappings) return;

    setSavingMappings(true);
    try {
      await saveCandidateProfileMappings(
        DEMO_COMPANY_ID,
        Object.entries(profileMappings).map(([formFieldId, candidateField]) => ({
          formFieldId,
          candidateField,
        })),
      );
      Alert.alert(
        'Profile mappings saved',
        'New applications will use these mappings.',
      );
    } catch (saveError) {
      Alert.alert(
        'Could not save profile mappings',
        saveError instanceof Error ? saveError.message : 'Please try again.',
      );
    } finally {
      setSavingMappings(false);
    }
  };

  const isDirty =
    name !== company.name ||
    industry !== company.industry ||
    location !== company.location ||
    website !== company.website ||
    hiringLink !== company.hiringLink ||
    about !== company.about ||
    vision !== company.vision;

  // Protect the screen against header, system and gesture navigation.
  usePreventRemove(isDirty && !saving && !discarded, ({ repeat }) => {
    const discardChanges = () => {
      // Turn prevention off first, then replay the blocked navigation.
      setDiscarded(true);
      repeat();
    };

    if (Platform.OS === 'web') {
      if (
        window.confirm(
          'Your company profile changes have not been saved. Discard them?',
        )
      ) {
        discardChanges();
      }
      return;
    }

    Alert.alert(
      'Discard changes?',
      'Your company profile changes have not been saved.',
      [
        {
          text: 'Keep editing',
          style: 'cancel',
        },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: discardChanges,
        },
      ],
    );
  });

  const leave = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/more');
  };

  const save = async () => {
    const trimmedName = name.trim();

    if (!trimmedName) {
      setError('Give your company a name so candidates know who is hiring.');
      nameInputRef.current?.focus();
      return;
    }

    setError(null);
    setSaving(true);

    const draft: CompanyProfile = {
      name: trimmedName,
      industry: industry.trim(),
      location: location.trim(),
      website: website.trim(),
      hiringLink: hiringLink.trim(),
      about: about.trim(),
      vision: vision.trim(),
    };

    try {
      await updateCompanyProfile(draft);

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      );

      leave();
    } catch {
      Alert.alert(
        'Could not save',
        'Your company profile could not be saved. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const shareHiringLink = async () => {
    const link = hiringLink.trim();

    if (!link) {
      Alert.alert(
        'Add a link first',
        'Save a public application link before sharing it with candidates.',
      );
      return;
    }

    const url = /^https?:\/\//i.test(link)
      ? link
      : `https://${link}`;

    try {
      await Share.share({
        message: `View open roles at ${name.trim() || 'our company'}: ${url}`,
      });
    } catch {
      // The share sheet can be cancelled without needing to surface an error.
    }
  };

  return (
    <Screen bottomPadding={48}>
      <SettingsScreenHeader
        eyebrow="Workspace"
        title="Company profile"
        subtitle="The identity candidates see when they open your application link."
        onBack={leave}
      />

      <View className="mt-5 flex-row items-center justify-between">
        <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-muted">
          Profile preview
        </Text>

        <View className="flex-row items-center gap-1.5">
          <View className="h-1.5 w-1.5 rounded-full bg-lime" />
          <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1px] text-muted">
            Live
          </Text>
        </View>
      </View>

      <CompanyPreview
        name={name}
        industry={industry}
        location={location}
        hiringLink={hiringLink}
      />

      <View className="mt-4 gap-3">
        <View className="rounded-[18px] border border-outline bg-surface p-4">
          <SectionHeader
            icon="briefcase"
            title="Company identity"
            detail="The details that introduce your team."
          />

          <View className="mt-4 gap-4">
            <View>
              <FieldLabel required>Company name</FieldLabel>

              <TextField
                label="Company name, required"
                placeholder="Northwind Studio"
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  if (error) setError(null);
                }}
                autoCapitalize="words"
                icon="briefcase"
                maxLength={80}
                error={error ?? undefined}
                inputRef={nameInputRef}
              />
            </View>

            <View>
              <FieldLabel hint="Optional">Industry</FieldLabel>

              <TextField
                label="Industry, optional"
                placeholder="Design & product studio"
                value={industry}
                onChangeText={setIndustry}
                autoCapitalize="sentences"
                icon="grid"
                maxLength={80}
              />
            </View>

            <View>
              <FieldLabel hint="Optional">Location</FieldLabel>

              <TextField
                label="Location, optional"
                placeholder="Lusaka, Zambia"
                value={location}
                onChangeText={setLocation}
                autoCapitalize="words"
                icon="map-pin"
                maxLength={80}
              />
            </View>

            <View>
              <FieldLabel hint="Optional">Website</FieldLabel>

              <TextField
                label="Website, optional"
                placeholder="northwind.studio"
                value={website}
                onChangeText={setWebsite}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                icon="globe"
                maxLength={80}
              />
            </View>
          </View>
        </View>

        <View className="rounded-[18px] border border-outline bg-surface p-4">
          <SectionHeader
            icon="user"
            title="Candidate profile mappings"
            detail="Choose which application answers populate candidate profiles."
          />

          {!mappingLoaded ? (
            <View className="mt-4 items-center py-4">
              <ActivityIndicator color="#c6f04a" />
            </View>
          ) : mappingFields.length === 0 ? (
            <Text className="mt-4 font-pt-serif text-[12px] leading-[18px] text-muted">
              Publish a vacancy application form to configure candidate mappings.
            </Text>
          ) : (
            <View className="mt-4 gap-3">
              {mappingFields.map((field) => (
                <View
                  key={field.id}
                  className="rounded-xl border border-outline bg-surface-raised p-3">
                  <Text className="font-poppins text-[12px] font-semibold text-mist">
                    {field.label}
                  </Text>
                  <View className="mt-2 flex-row flex-wrap gap-2">
                    <Pressable
                      onPress={() =>
                        setProfileMappings((current) => {
                          const next = { ...current };
                          delete next[field.id];
                          return next;
                        })
                      }
                      disabled={savingMappings}
                      accessibilityRole="button"
                      accessibilityState={{
                        disabled: savingMappings,
                        selected: !profileMappings[field.id],
                      }}
                      className={`rounded-[10px] border px-3 py-2 ${
                        !profileMappings[field.id]
                          ? 'border-electric bg-electric'
                          : 'border-outline bg-surface'
                      }`}>
                      <Text
                        className={`font-poppins text-[10px] font-semibold ${
                          !profileMappings[field.id]
                            ? 'text-mist'
                            : 'text-muted'
                        }`}>
                        Not mapped
                      </Text>
                    </Pressable>
                    {CANDIDATE_PROFILE_OPTIONS.map((option) => {
                      const selected = profileMappings[field.id] === option.value;
                      return (
                        <Pressable
                          key={option.value}
                          onPress={() =>
                            setProfileMappings((current) => ({
                              ...current,
                              [field.id]: option.value,
                            }))
                          }
                          disabled={savingMappings}
                          accessibilityRole="button"
                          accessibilityState={{ disabled: savingMappings, selected }}
                          className={`rounded-[10px] border px-3 py-2 ${
                            selected
                              ? 'border-electric bg-electric/20'
                              : 'border-outline bg-surface'
                          }`}>
                          <Text
                            className={`font-poppins text-[10px] font-semibold ${
                              selected ? 'text-[#b8c5ff]' : 'text-muted'
                            }`}>
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}

              <Pressable
                onPress={() => void saveMappings()}
                disabled={savingMappings}
                accessibilityRole="button"
                accessibilityState={{ disabled: savingMappings, busy: savingMappings }}
                className={`mt-1 h-11 flex-row items-center justify-center gap-2 rounded-[10px] bg-electric ${
                  savingMappings ? 'opacity-70' : 'active:opacity-90'
                }`}>
                {savingMappings ? (
                  <ActivityIndicator size="small" color={COLORS.lime} />
                ) : null}
                <Text className="font-poppins text-[13px] font-semibold text-mist">
                  {savingMappings ? 'Saving…' : 'Save profile mappings'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        <View className="rounded-[18px] border border-outline bg-surface p-4">
          <SectionHeader
            icon="link"
            title="Public hiring link"
            detail="This is the address candidates use to find your roles."
          />

          <View className="mt-4">
            <FieldLabel hint="Optional">Application link</FieldLabel>

            <TextField
              label="Application link, optional"
              placeholder="swit.app/northwind"
              value={hiringLink}
              onChangeText={setHiringLink}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              icon="link"
              maxLength={80}
            />

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                void shareHiringLink();
              }}
              accessibilityRole="button"
              accessibilityLabel="Share hiring link"
              className={`mt-3 h-11 flex-row items-center justify-center gap-2 rounded-[10px] ${
                hiringLink.trim()
                  ? 'bg-electric active:opacity-90'
                  : 'bg-surface-raised'
              }`}
            >
              <Feather
                name="share-2"
                size={14}
                color={hiringLink.trim() ? '#ffffff' : COLORS.steel}
              />

              <Text
                className={`font-poppins text-[12px] font-semibold ${
                  hiringLink.trim() ? 'text-white' : 'text-muted'
                }`}
              >
                {hiringLink.trim()
                  ? 'Share hiring link'
                  : 'Add a link to share'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View className="rounded-[18px] border border-outline bg-surface p-4">
          <SectionHeader
            icon="file-text"
            title="Your story"
            detail="A little context helps candidates understand the team behind the role."
          />

          <View className="mt-4 gap-5">
            <StoryField
              label="About the company"
              value={about}
              onChangeText={setAbout}
              placeholder="What does your company build, and who is it for?"
              maxLength={600}
              hint="Optional"
            />

            <StoryField
              label="Hiring vision"
              value={vision}
              onChangeText={setVision}
              placeholder="What does thoughtful hiring look like for your team?"
              maxLength={400}
              hint="Optional"
            />
          </View>
        </View>
      </View>

      <Pressable
        onPress={() => void save()}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel="Save company profile"
        className={`mt-5 h-12 flex-row items-center justify-center gap-2 rounded-[10px] bg-electric active:opacity-90 ${
          saving ? 'opacity-70' : ''
        }`}
      >
        {saving ? (
          <ActivityIndicator color={COLORS.lime} />
        ) : (
          <Feather name="check" size={16} color="#ffffff" />
        )}

        <Text className="font-poppins text-[15px] font-semibold text-white">
          {saving ? 'Saving…' : 'Save changes'}
        </Text>
      </Pressable>
    </Screen>
  );
}
