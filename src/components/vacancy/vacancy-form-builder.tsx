import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import * as Crypto from 'expo-crypto';
import { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Switch,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/ui';
import {
    type FormDefinition,
    type FormFieldDefinition,
    type FormFieldType,
    type FormSectionDefinition,
    type JobCategory,
    type JobRole,
} from '@/constants/recruitment';
import type { Vacancy } from '@/constants/workspace';
import {
    getJobCategoriesWithRoles,
    getRoleFormTemplate,
    getVacancyFormVersion,
    publishVacancyFormVersion,
    type RoleFormTemplate,
    type VacancyFormVersion,
} from '@/db';

const FIELD_TYPE_LABELS: Record<FormFieldType, string> = {
  short_text: 'Short text',
  long_text: 'Long text',
  email: 'Email',
  phone: 'Phone',
  number: 'Number',
  date: 'Date',
  single_choice: 'Single choice',
  multi_choice: 'Multiple choice',
  yes_no: 'Yes / No',
  file_upload: 'File upload',
};

const FIELD_TYPE_OPTIONS: {
  key: FormFieldType;
  label: string;
  icon: FeatherIconName;
}[] = [
  { key: 'short_text', label: 'Short text', icon: 'type' },
  { key: 'long_text', label: 'Long text', icon: 'align-left' },
  { key: 'email', label: 'Email', icon: 'mail' },
  { key: 'phone', label: 'Phone', icon: 'phone' },
  { key: 'number', label: 'Number', icon: 'hash' },
  { key: 'date', label: 'Date', icon: 'calendar' },
  { key: 'single_choice', label: 'Single choice', icon: 'circle' },
  { key: 'multi_choice', label: 'Multiple choice', icon: 'check-square' },
  { key: 'yes_no', label: 'Yes / No', icon: 'toggle-left' },
  { key: 'file_upload', label: 'File upload', icon: 'upload' },
];

function blankDefinition(): FormDefinition {
  return {
    templateId: 'custom',
    version: 1,
    sections: [
      {
        id: `section-${Crypto.randomUUID()}`,
        title: 'Personal information',
        description: '',
        sortOrder: 0,
        fields: [],
      },
    ],
  };
}

function reindexSections(sections: FormSectionDefinition[]) {
  return sections.map((section, index) => ({
    ...section,
    sortOrder: index,
    fields: section.fields.map((field, fieldIndex) => ({
      ...field,
      sortOrder: fieldIndex,
    })),
  }));
}

type IconButtonProps = {
  icon: FeatherIconName;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
};

function IconButton({
  icon,
  label,
  onPress,
  tone = 'default',
}: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      className={`h-8 w-8 items-center justify-center rounded-full active:opacity-70 ${
        tone === 'danger' ? 'bg-[#3a2024]' : 'bg-surface-raised'
      }`}>
      <Feather
        name={icon}
        size={13}
        color={tone === 'danger' ? '#ffb4ab' : '#a3aab3'}
      />
    </Pressable>
  );
}

function FieldLabel({ children }: { children: string }) {
  return (
    <Text className="mb-2 ml-1 font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
      {children}
    </Text>
  );
}

type FieldEditorProps = {
  visible: boolean;
  sectionTitle: string;
  initial: FormFieldDefinition | null;
  onClose: () => void;
  onSave: (field: FormFieldDefinition) => void;
};

function FieldEditorModal({
  visible,
  sectionTitle,
  initial,
  onClose,
  onSave,
}: FieldEditorProps) {
  const insets = useSafeAreaInsets();

  // Initialise the editor from the selected field when this component mounts.
  // The parent conditionally mounts this modal whenever a question is opened.
  const [label, setLabel] = useState(() => initial?.label ?? '');
  const [description, setDescription] = useState(
    () => initial?.description ?? '',
  );
  const [type, setType] = useState<FormFieldType>(
    () => initial?.type ?? 'short_text',
  );
  const [required, setRequired] = useState(
    () => initial?.required ?? false,
  );
  const [options, setOptions] = useState(
    () => initial?.options?.join('\n') ?? '',
  );
  const [acceptedTypes, setAcceptedTypes] = useState(
    () => initial?.acceptedTypes?.join(', ') ?? 'PDF, DOC, DOCX',
  );
  const [maxFiles, setMaxFiles] = useState(
    () => String(initial?.maxFiles ?? 1),
  );
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(
    () => String(initial?.maxFileSizeMb ?? 10),
  );
  const [placeholder, setPlaceholder] = useState(
    () => initial?.placeholder ?? '',
  );

  const isChoice = type === 'single_choice' || type === 'multi_choice';
  const isUpload = type === 'file_upload';

  const save = () => {
    const trimmedLabel = label.trim();

    if (!trimmedLabel) {
      Alert.alert('Add a question', 'Every field needs a label.');
      return;
    }

    const parsedOptions = options
      .split('\n')
      .map((option) => option.trim())
      .filter(Boolean);

    if (isChoice && parsedOptions.length < 2) {
      Alert.alert(
        'Add answer options',
        'Choice fields need at least two options, one per line.',
      );
      return;
    }

    onSave({
      id: initial?.id ?? `field-${Crypto.randomUUID()}`,
      label: trimmedLabel,
      description: description.trim() || undefined,
      type,
      required,
      options: isChoice ? parsedOptions : undefined,
      placeholder: placeholder.trim() || undefined,
      acceptedTypes: isUpload
        ? acceptedTypes
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean)
        : undefined,
      maxFiles: isUpload ? Math.max(1, Number(maxFiles) || 1) : undefined,
      maxFileSizeMb: isUpload
        ? Math.max(1, Number(maxFileSizeMb) || 10)
        : undefined,
      sortOrder: initial?.sortOrder ?? 0,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end bg-carbon/40"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View
          className="max-h-[92%] rounded-t-[32px] border-t border-outline bg-surface px-6 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 12 }}>
          <View className="mx-auto h-1.5 w-10 rounded-full bg-white/25" />

          <View className="mt-4 flex-row items-start justify-between">
            <View className="flex-1">
              <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[2px] text-steel">
                {initial ? 'Edit question' : 'New question'}
              </Text>
              <Text
                numberOfLines={1}
                className="mt-1 font-poppins text-[17px] font-semibold text-mist">
                {sectionTitle}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close question editor"
              className="-mt-1 h-10 w-10 items-center justify-center rounded-full border border-outline bg-surface active:opacity-70">
              <Feather name="x" size={18} color="#eef0f2" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 8 }}>
            <FieldLabel>Question</FieldLabel>
            <TextInput
              value={label}
              onChangeText={setLabel}
              placeholder="e.g. Tell us about your experience"
              placeholderTextColor="#a3aab3"
              className="rounded-2xl border border-outline bg-surface-raised px-4 py-3 font-poppins text-[14px] text-mist"
            />

            <View className="mt-3 rounded-2xl border border-dashed border-outline bg-surface-raised p-4">
              <Text className="font-poppins text-[9px] font-semibold uppercase tracking-[1.4px] text-steel">
                Candidate preview
              </Text>
              <Text className="mt-2 font-poppins text-[13px] font-semibold text-mist">
                {label.trim() || 'Your question'}
                {required ? ' *' : ''}
              </Text>
              {description.trim() ? (
                <Text className="mt-1 font-pt-serif text-[12px] leading-[17px] text-steel">
                  {description.trim()}
                </Text>
              ) : null}
              <View className="mt-3 min-h-[48px] justify-center rounded-xl border border-outline bg-surface px-3">
                <Text className="font-poppins text-[12px] text-steel/70">
                  {isChoice
                    ? 'Candidate chooses from the answer options'
                    : isUpload
                      ? 'Candidate selects a document'
                      : placeholder.trim() || 'Candidate enters an answer'}
                </Text>
              </View>
            </View>

            <View className="mt-4">
              <FieldLabel>Instructions</FieldLabel>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Optional helper text shown under the question"
                placeholderTextColor="#a3aab3"
                multiline
                textAlignVertical="top"
                className="min-h-[76px] rounded-2xl border border-outline bg-surface-raised px-4 py-3 font-pt-serif text-[13px] leading-[20px] text-mist"
              />
            </View>

            <View className="mt-4">
              <FieldLabel>Answer type</FieldLabel>
              <View className="flex-row flex-wrap gap-2">
                {FIELD_TYPE_OPTIONS.map((option) => {
                  const isActive = option.key === type;

                  return (
                    <Pressable
                      key={option.key}
                      onPress={() => setType(option.key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={option.label}
                      className={
                        isActive
                           ? 'h-10 flex-row items-center gap-1.5 rounded-full bg-electric px-3.5'
                           : 'h-10 flex-row items-center gap-1.5 rounded-full border border-outline bg-surface px-3.5 active:opacity-70'
                      }>
                      <Feather
                        name={option.icon}
                        size={12}
                        color={isActive ? '#ffffff' : '#a3aab3'}
                      />
                      <Text
                        className={
                          isActive
                            ? 'font-poppins text-[11px] font-semibold text-mist'
                            : 'font-poppins text-[11px] font-medium text-mist'
                        }>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="mt-4 flex-row items-center justify-between rounded-2xl border border-outline bg-surface px-4 py-3">
              <View className="flex-1 pr-3">
                <Text className="font-poppins text-[12.5px] font-semibold text-mist">
                  Required question
                </Text>
                <Text className="mt-0.5 font-pt-serif text-[12px] leading-[17px] text-steel">
                  Candidates cannot submit without answering.
                </Text>
              </View>
              <Switch
                value={required}
                onValueChange={setRequired}
                trackColor={{ false: '#55606d', true: '#2547e8' }}
                thumbColor={required ? '#c6f04a' : '#ffffff'}
              />
            </View>

            {isChoice ? (
              <View className="mt-4">
                <FieldLabel>Options · one per line</FieldLabel>
                <TextInput
                  value={options}
                  onChangeText={setOptions}
                  placeholder={'Option one\nOption two\nOption three'}
                  placeholderTextColor="#a3aab3"
                  multiline
                  textAlignVertical="top"
                  className="min-h-[100px] rounded-2xl border border-outline bg-surface-raised px-4 py-3 font-poppins text-[13px] leading-[22px] text-mist"
                />
              </View>
            ) : null}

            {isUpload ? (
              <View className="mt-4 gap-3">
                <View>
                  <FieldLabel>Accepted file types</FieldLabel>
                  <TextInput
                    value={acceptedTypes}
                    onChangeText={setAcceptedTypes}
                    placeholder="PDF, DOC, DOCX"
                    placeholderTextColor="#a3aab3"
                    autoCapitalize="characters"
                    className="rounded-2xl border border-outline bg-surface-raised px-4 py-3 font-poppins text-[13px] text-mist"
                  />
                </View>

                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <FieldLabel>Max files</FieldLabel>
                    <TextInput
                      value={maxFiles}
                      onChangeText={setMaxFiles}
                      keyboardType="number-pad"
                      className="rounded-2xl border border-outline bg-surface-raised px-4 py-3 font-poppins text-[13px] text-mist"
                    />
                  </View>

                  <View className="flex-1">
                    <FieldLabel>Max size · MB</FieldLabel>
                    <TextInput
                      value={maxFileSizeMb}
                      onChangeText={setMaxFileSizeMb}
                      keyboardType="number-pad"
                      className="rounded-2xl border border-outline bg-surface-raised px-4 py-3 font-poppins text-[13px] text-mist"
                    />
                  </View>
                </View>

                <Text className="ml-1 font-pt-serif text-[12px] leading-[18px] text-steel">
                  Each upload slot is its own question, so you can ask for a CV
                  and a portfolio separately with different rules.
                </Text>
              </View>
            ) : null}

            {!isChoice && !isUpload ? (
              <View className="mt-4">
                <FieldLabel>Placeholder · optional</FieldLabel>
                <TextInput
                  value={placeholder}
                  onChangeText={setPlaceholder}
                  placeholder="Shown inside the empty field"
                  placeholderTextColor="#a3aab3"
                  className="rounded-2xl border border-outline bg-surface-raised px-4 py-3 font-poppins text-[13px] text-mist"
                />
              </View>
            ) : null}
          </ScrollView>

          <View className="pt-2">
            <PrimaryButton label="save question" onPress={save} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type TemplatePickerProps = {
  visible: boolean;
  onClose: () => void;
  onUseTemplate: (template: RoleFormTemplate) => void;
  onStartFromScratch: () => void;
};

function TemplatePickerModal({
  visible,
  onClose,
  onUseTemplate,
  onStartFromScratch,
}: TemplatePickerProps) {
  const insets = useSafeAreaInsets();

  // null = not loaded yet
  const [categories, setCategories] = useState<
    (JobCategory & { roles: JobRole[] })[] | null
  >(null);

  // What the person tapped. The effective selection is derived below, so
  // there is no need to set defaults from inside an effect.
  const [chosenCategoryId, setChosenCategoryId] = useState<string | null>(null);
  const [chosenRoleId, setChosenRoleId] = useState<string | null>(null);

  // The template is stored together with the role it belongs to, so a stale
  // template is never shown for a different role.
  const [loaded, setLoaded] = useState<{
    roleId: string;
    template: RoleFormTemplate | null;
  } | null>(null);

  const activeCategory =
    categories?.find((category) => category.id === chosenCategoryId) ??
    categories?.[0];
  const selectedCategoryId = activeCategory?.id ?? null;
  const roles = activeCategory?.roles ?? [];
  const selectedRoleId =
    roles.find((role) => role.id === chosenRoleId)?.id ?? roles[0]?.id ?? null;

  const loading = categories === null;
  const template = loaded?.roleId === selectedRoleId ? loaded.template : null;
  const loadingTemplate =
    selectedRoleId !== null && loaded?.roleId !== selectedRoleId;

  useEffect(() => {
    if (!visible || categories !== null) return;

    let active = true;

    getJobCategoriesWithRoles()
      .then((next) => {
        if (active) setCategories(next);
      })
      .catch((error) => {
        console.warn('Could not load role templates.', error);
        if (active) setCategories([]);
      });

    return () => {
      active = false;
    };
  }, [visible, categories]);

  useEffect(() => {
    if (!visible || !selectedRoleId) return;

    let active = true;

    getRoleFormTemplate(selectedRoleId)
      .then((next) => {
        if (active) setLoaded({ roleId: selectedRoleId, template: next });
      })
      .catch((error) => {
        console.warn('Could not load the selected template.', error);
        if (active) setLoaded({ roleId: selectedRoleId, template: null });
      });

    return () => {
      active = false;
    };
  }, [selectedRoleId, visible]);

  const fieldCount =
    template?.definition.sections.reduce(
      (total, section) => total + section.fields.length,
      0,
    ) ?? 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-carbon/40">
        <View
          className="max-h-[92%] rounded-t-[32px] border-t border-outline bg-surface px-6 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 12 }}>
          <View className="mx-auto h-1.5 w-10 rounded-full bg-white/25" />

          <View className="mt-4 flex-row items-start justify-between">
            <View className="flex-1">
              <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[2px] text-steel">
                Application form
              </Text>
              <Text className="mt-1 font-poppins text-[20px] font-bold tracking-[-0.3px] text-mist">
                Choose a template
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close template picker"
              className="-mt-1 h-10 w-10 items-center justify-center rounded-full border border-outline bg-surface active:opacity-70">
              <Feather name="x" size={18} color="#eef0f2" />
            </Pressable>
          </View>

          <Text className="mt-2 font-pt-serif text-[13px] leading-[20px] text-muted">
            Start with a role-specific template, then tailor it for this
            vacancy. Your changes only affect this role.
          </Text>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 8 }}>
            {loading ? (
              <View className="items-center py-8">
                <ActivityIndicator color="#c6f04a" />
              </View>
            ) : (
              <>
                <Text className="mb-2 ml-1 font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
                  Category
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
                  {(categories ?? []).map((category) => {
                    const isActive = category.id === selectedCategoryId;

                    return (
                      <Pressable
                        key={category.id}
                        onPress={() => {
                          setChosenCategoryId(category.id);
                          setChosenRoleId(null); // falls back to first role
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive }}
                        accessibilityLabel={category.name}
                        className={
                          isActive
                            ? 'h-10 items-center justify-center rounded-full bg-electric px-4'
                            : 'h-10 items-center justify-center rounded-full border border-outline bg-surface px-4 active:opacity-70'
                        }>
                        <Text
                          className={
                            isActive
                              ? 'font-poppins text-[11.5px] font-semibold text-mist'
                              : 'font-poppins text-[11.5px] font-medium text-mist'
                          }>
                          {category.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <Text className="mb-2 ml-1 mt-5 font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
                  Role
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {roles.map((role) => {
                    const isActive = role.id === selectedRoleId;

                    return (
                      <Pressable
                        key={role.id}
                        onPress={() => setChosenRoleId(role.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive }}
                        accessibilityLabel={role.name}
                        className={
                          isActive
                            ? 'h-10 items-center justify-center rounded-full bg-electric px-4'
                            : 'h-10 items-center justify-center rounded-full border border-outline bg-surface px-4 active:opacity-70'
                        }>
                        <Text
                          className={
                            isActive
                              ? 'font-poppins text-[11.5px] font-semibold text-white'
                              : 'font-poppins text-[11.5px] font-medium text-mist'
                          }>
                          {role.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View className="mt-5 rounded-3xl border border-outline bg-surface p-4">
                  {loadingTemplate ? (
                    <View className="items-center py-4">
                      <ActivityIndicator color="#c6f04a" />
                    </View>
                  ) : template ? (
                    <>
                      <View className="flex-row items-start justify-between gap-3">
                        <View className="flex-1">
                          <Text className="font-poppins text-[15px] font-semibold text-mist">
                            {template.name}
                          </Text>
                          <Text className="mt-1 font-pt-serif text-[12.5px] leading-[19px] text-steel">
                            {template.description ??
                              'A ready-to-use application form for this role.'}
                          </Text>
                        </View>
                        <View className="rounded-full bg-lime/50 px-2.5 py-1">
                          <Text className="font-poppins text-[10px] font-semibold text-carbon">
                            {template.definition.sections.length} sections
                          </Text>
                        </View>
                      </View>

                      <View className="mt-3 flex-row flex-wrap gap-2">
                        <View className="rounded-full bg-surface-raised px-2.5 py-1">
                          <Text className="font-poppins text-[10px] font-medium text-steel">
                            {fieldCount} questions
                          </Text>
                        </View>
                        <View className="rounded-full bg-surface-raised px-2.5 py-1">
                          <Text className="font-poppins text-[10px] font-medium text-steel">
                            Upload slots included
                          </Text>
                        </View>
                      </View>
                    </>
                  ) : (
                    <Text className="font-pt-serif text-[13px] text-steel">
                      No template is available for this role yet. You can still
                      build a form from scratch.
                    </Text>
                  )}
                </View>

                <View className="mt-4 gap-2">
                  <PrimaryButton
                    label="use this template"
                    disabled={!template}
                    onPress={() => {
                      if (template) onUseTemplate(template);
                    }}
                  />
                  <PrimaryButton
                    label="start from scratch"
                    variant="ghost"
                    onPress={onStartFromScratch}
                  />
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

type Props = {
  vacancy: Vacancy;
};

// Keyed by vacancy id so switching vacancies remounts the editor with fresh
// state, instead of resetting `loading` from inside an effect.
export function ApplicationFormBuilder({ vacancy }: Props) {
  return <VacancyFormEditor key={vacancy.id} vacancy={vacancy} />;
}

function VacancyFormEditor({ vacancy }: Props) {
  const [version, setVersion] = useState<VacancyFormVersion | null>(null);
  const [definition, setDefinition] = useState<FormDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [templatePickerVisible, setTemplatePickerVisible] = useState(false);
  const [fieldEditor, setFieldEditor] = useState<{
    sectionId: string;
    field: FormFieldDefinition | null;
  } | null>(null);

  useEffect(() => {
    let active = true;

    getVacancyFormVersion(vacancy.id)
      .then((next) => {
        if (!active) return;
        setVersion(next);
        // null means "never published", so a blank draft is the right start.
        setDefinition(next?.definition ?? blankDefinition());
      })
      .catch((error) => {
        console.warn('Could not load the application form.', error);
        // Never fall back to a blank form here: publishing it would overwrite
        // a form that exists but failed to load.
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [vacancy.id, reloadKey]);

  const retryLoad = () => {
    setLoadFailed(false);
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  const sectionCount = definition?.sections.length ?? 0;
  const fieldCount = useMemo(
    () =>
      definition?.sections.reduce(
        (total, section) => total + section.fields.length,
        0,
      ) ?? 0,
    [definition],
  );
  const isDirty =
    Boolean(definition) &&
    JSON.stringify(definition) !== JSON.stringify(version?.definition);

  const updateSection = (
    sectionId: string,
    patch: Partial<FormSectionDefinition>,
  ) => {
    setDefinition((current) =>
      current
        ? {
            ...current,
            sections: current.sections.map((section) =>
              section.id === sectionId ? { ...section, ...patch } : section,
            ),
          }
        : current,
    );
  };

  const addSection = () => {
    setDefinition((current) =>
      current
        ? {
            ...current,
            sections: [
              ...current.sections,
              {
                id: `section-${Crypto.randomUUID()}`,
                title: 'New section',
                description: '',
                sortOrder: current.sections.length,
                fields: [],
              },
            ],
          }
        : current,
    );
  };

  const moveSection = (sectionId: string, direction: -1 | 1) => {
    setDefinition((current) => {
      if (!current) return current;

      const index = current.sections.findIndex(
        (section) => section.id === sectionId,
      );
      const target = index + direction;

      if (index < 0 || target < 0 || target >= current.sections.length) {
        return current;
      }

      const sections = [...current.sections];
      [sections[index], sections[target]] = [sections[target], sections[index]];

      return { ...current, sections: reindexSections(sections) };
    });
  };

  const deleteSection = (sectionId: string) => {
    Alert.alert(
      'Remove this section?',
      'The questions inside it will be removed from the draft form. Published versions are not changed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove section',
          style: 'destructive',
          onPress: () => {
            setDefinition((current) =>
              current
                ? {
                    ...current,
                    sections: reindexSections(
                      current.sections.filter(
                        (section) => section.id !== sectionId,
                      ),
                    ),
                  }
                : current,
            );
          },
        },
      ],
    );
  };

  const saveField = (field: FormFieldDefinition) => {
    if (!fieldEditor) return;

    setDefinition((current) => {
      if (!current) return current;

      return {
        ...current,
        sections: current.sections.map((section) => {
          if (section.id !== fieldEditor.sectionId) return section;

          const exists = section.fields.some((item) => item.id === field.id);
          const fields = exists
            ? section.fields.map((item) =>
                item.id === field.id ? field : item,
              )
            : [...section.fields, field];

          return {
            ...section,
            fields: fields.map((item, index) => ({
              ...item,
              sortOrder: index,
            })),
          };
        }),
      };
    });

    setFieldEditor(null);
  };

  const moveField = (
    sectionId: string,
    fieldId: string,
    direction: -1 | 1,
  ) => {
    setDefinition((current) => {
      if (!current) return current;

      return {
        ...current,
        sections: current.sections.map((section) => {
          if (section.id !== sectionId) return section;

          const index = section.fields.findIndex(
            (field) => field.id === fieldId,
          );
          const target = index + direction;

          if (index < 0 || target < 0 || target >= section.fields.length) {
            return section;
          }

          const fields = [...section.fields];
          [fields[index], fields[target]] = [fields[target], fields[index]];

          return {
            ...section,
            fields: fields.map((field, fieldIndex) => ({
              ...field,
              sortOrder: fieldIndex,
            })),
          };
        }),
      };
    });
  };

  const deleteField = (sectionId: string, fieldId: string) => {
    Alert.alert(
      'Remove this question?',
      'It will be removed from the draft form. Published versions are not changed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove question',
          style: 'destructive',
          onPress: () => {
            setDefinition((current) =>
              current
                ? {
                    ...current,
                    sections: current.sections.map((section) =>
                      section.id === sectionId
                        ? {
                            ...section,
                            fields: section.fields
                              .filter((field) => field.id !== fieldId)
                              .map((field, index) => ({
                                ...field,
                                sortOrder: index,
                              })),
                          }
                        : section,
                    ),
                  }
                : current,
            );
          },
        },
      ],
    );
  };

  const publish = () => {
    if (!definition) return;

    if (definition.sections.length === 0) {
      Alert.alert(
        'Add a section first',
        'A form needs at least one section before it can be published.',
      );
      return;
    }

    const publishChanges = () => {
      setPublishing(true);

      publishVacancyFormVersion(vacancy.id, definition, definition.templateId)
        .then((next) => {
          setVersion(next);
          setDefinition(next.definition);
          Alert.alert(
            'Form published',
            `Candidates will now see version ${next.versionNumber}. Existing applications keep the version they were submitted with.`,
          );
        })
        .catch((error) => {
          Alert.alert(
            'Could not publish the form',
            error instanceof Error ? error.message : 'Please try again.',
          );
        })
        .finally(() => setPublishing(false));
    };

    Alert.alert(
      version ? 'Publish new form version?' : 'Publish application form?',
      version
        ? 'Candidates will use the next immutable form version. Existing applications remain unchanged.'
        : 'Candidates will use this form when they open the vacancy application link.',
      [
        { text: 'Not yet', style: 'cancel' },
        { text: 'Publish form', onPress: publishChanges },
      ],
    );
  };

  const editingSection = fieldEditor
    ? definition?.sections.find(
        (section) => section.id === fieldEditor.sectionId,
      )
    : undefined;

  // All hooks are above this point, so this early return is safe. In the
  // failed state none of the editing or publishing UI is rendered.
  if (loadFailed) {
    return (
      <View
        accessibilityLiveRegion="polite"
        className="items-center rounded-3xl border border-outline bg-surface p-6">
        <View className="h-11 w-11 items-center justify-center rounded-full bg-[#3a2024]">
          <Feather name="wifi-off" size={18} color="#ffb4ab" />
        </View>

        <Text className="mt-4 text-center font-poppins text-[15px] font-semibold text-mist">
          Couldn’t load the application form
        </Text>

        <Text className="mt-1 text-center font-pt-serif text-[13px] leading-[20px] text-muted">
          Your published form is safe. Check your connection and try again
          before making any changes.
        </Text>

        <View className="mt-4 self-stretch">
          <PrimaryButton label="try again" onPress={retryLoad} />
        </View>
      </View>
    );
  }

  return (
    <View>
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="font-poppins text-[16px] font-semibold text-mist">
            Application form
          </Text>
          <Text className="mt-1 font-pt-serif text-[13px] leading-[20px] text-steel">
            Design the questions candidates will see before they apply.
          </Text>
        </View>

        <View className="rounded-full bg-surface-raised px-3 py-1.5">
          <Text className="font-poppins text-[10px] font-semibold text-mist">
            {version ? `v${version.versionNumber}` : 'Not published'}
          </Text>
        </View>
      </View>

      <View className="mt-4 rounded-3xl border border-outline bg-surface p-4">
        <View className="flex-row flex-wrap gap-2">
          <View className="rounded-full bg-surface-raised px-3 py-1.5">
            <Text className="font-poppins text-[10.5px] font-medium text-steel">
              {sectionCount} {sectionCount === 1 ? 'section' : 'sections'}
            </Text>
          </View>
          <View className="rounded-full bg-surface-raised px-3 py-1.5">
            <Text className="font-poppins text-[10.5px] font-medium text-steel">
              {fieldCount} {fieldCount === 1 ? 'question' : 'questions'}
            </Text>
          </View>
          {isDirty ? (
            <View className="rounded-full bg-[#fdecc8] px-3 py-1.5">
              <Text className="font-poppins text-[10.5px] font-semibold text-[#8a5a00]">
                Unpublished changes
              </Text>
            </View>
          ) : null}
        </View>

        <Text className="mt-3 font-pt-serif text-[12.5px] leading-[19px] text-steel">
          Published forms are saved as snapshots. Editing this draft does not
          change applications already submitted with an earlier version.
        </Text>

        <View className="mt-4 flex-row gap-2">
          <Pressable
            onPress={() => setTemplatePickerVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Choose a form template"
            className="h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-outline bg-surface-raised active:opacity-70">
            <Feather name="copy" size={14} color="#eef0f2" />
            <Text className="font-poppins text-[12px] font-semibold text-mist">
              Choose template
            </Text>
          </Pressable>

          <Pressable
            onPress={publish}
            disabled={publishing || loading || loadFailed || !definition}
            accessibilityRole="button"
            accessibilityLabel="Publish form changes"
            className="h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-electric active:opacity-90 disabled:opacity-50">
            {publishing ? (
              <ActivityIndicator color="#c6f04a" size="small" />
            ) : (
              <Feather name="upload-cloud" size={14} color="#c6f04a" />
            )}
            <Text className="font-poppins text-[12px] font-semibold text-mist">
              {publishing ? 'Publishing…' : 'Publish changes'}
            </Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View className="items-center py-10">
          <ActivityIndicator color="#c6f04a" />
          <Text className="mt-3 font-pt-serif text-[13px] text-steel">
            Loading the application form…
          </Text>
        </View>
      ) : definition ? (
        <View className="mt-4 gap-4">
          {definition.sections.map((section, sectionIndex) => (
            <View
              key={section.id}
              className="rounded-3xl border border-outline bg-surface p-4">
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1">
                  <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.6px] text-steel">
                    Section {sectionIndex + 1}
                  </Text>
                  <TextInput
                    value={section.title}
                    onChangeText={(title) =>
                      updateSection(section.id, { title })
                    }
                    placeholder="Section title"
                    placeholderTextColor="#a3aab3"
                    className="mt-1.5 rounded-2xl border border-outline bg-surface-raised px-3 py-2.5 font-poppins text-[14px] font-semibold text-mist"
                  />
                </View>

                <View className="mt-4 flex-row gap-1">
                  <IconButton
                    icon="chevron-up"
                    label="Move section up"
                    onPress={() => moveSection(section.id, -1)}
                  />
                  <IconButton
                    icon="chevron-down"
                    label="Move section down"
                    onPress={() => moveSection(section.id, 1)}
                  />
                  <IconButton
                    icon="trash-2"
                    label="Remove section"
                    tone="danger"
                    onPress={() => deleteSection(section.id)}
                  />
                </View>
              </View>

              <TextInput
                value={section.description ?? ''}
                onChangeText={(description) =>
                  updateSection(section.id, { description })
                }
                placeholder="Optional section instructions"
                placeholderTextColor="#a3aab3"
                multiline
                textAlignVertical="top"
                className="mt-2 min-h-[44px] rounded-2xl border border-outline bg-surface-raised px-3 py-2.5 font-pt-serif text-[12.5px] leading-[18px] text-mist"
              />

              <View className="mt-3 gap-2">
                {section.fields.length > 0 ? (
                  section.fields.map((field, fieldIndex) => (
                    <View
                      key={field.id}
                      className="flex-row items-start gap-2 rounded-2xl border border-outline bg-surface-raised p-3">
                      <View className="h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface">
                        <Text className="font-poppins text-[10px] font-semibold text-mist">
                          {fieldIndex + 1}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <Text className="font-poppins text-[13px] font-semibold text-mist">
                          {field.label}
                        </Text>
                        <Text className="mt-0.5 font-poppins text-[10.5px] font-medium text-steel">
                          {FIELD_TYPE_LABELS[field.type]} ·{' '}
                          {field.required ? 'Required' : 'Optional'}
                        </Text>
                        {field.type === 'file_upload' ? (
                          <Text className="mt-1 font-pt-serif text-[11.5px] leading-[17px] text-steel">
                            {field.acceptedTypes?.join(', ') || 'Any file'} · up
                            to {field.maxFiles ?? 1} file
                            {(field.maxFiles ?? 1) === 1 ? '' : 's'} ·{' '}
                            {field.maxFileSizeMb ?? 10}MB each
                          </Text>
                        ) : null}
                        {field.description ? (
                          <Text
                            numberOfLines={2}
                            className="mt-1 font-pt-serif text-[11.5px] leading-[17px] text-steel">
                            {field.description}
                          </Text>
                        ) : null}
                      </View>

                      <View className="flex-row gap-1">
                        <IconButton
                          icon="chevron-up"
                          label="Move question up"
                          onPress={() => moveField(section.id, field.id, -1)}
                        />
                        <IconButton
                          icon="chevron-down"
                          label="Move question down"
                          onPress={() => moveField(section.id, field.id, 1)}
                        />
                        <IconButton
                          icon="edit-2"
                          label="Edit question"
                          onPress={() =>
                            setFieldEditor({
                              sectionId: section.id,
                              field,
                            })
                          }
                        />
                        <IconButton
                          icon="trash-2"
                          label="Remove question"
                          tone="danger"
                          onPress={() => deleteField(section.id, field.id)}
                        />
                      </View>
                    </View>
                  ))
                ) : (
                  <View className="rounded-2xl border border-dashed border-outline bg-surface-raised px-4 py-5">
                    <Text className="text-center font-poppins text-[11.5px] font-semibold text-mist">
                      This section is empty
                    </Text>
                    <Text className="mt-1 text-center font-pt-serif text-[12px] leading-[18px] text-steel">
                      Add a question to start collecting candidate answers.
                    </Text>
                  </View>
                )}

                <Pressable
                  onPress={() =>
                    setFieldEditor({ sectionId: section.id, field: null })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Add a question to ${section.title}`}
                  className="h-11 flex-row items-center justify-center gap-1.5 rounded-full border border-dashed border-outline bg-surface-raised active:opacity-70">
                  <Feather name="plus" size={14} color="#eef0f2" />
                  <Text className="font-poppins text-[12px] font-semibold text-mist">
                    Add question
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}

          <Pressable
            onPress={addSection}
            accessibilityRole="button"
            accessibilityLabel="Add a form section"
            className="h-12 flex-row items-center justify-center gap-1.5 rounded-full border border-dashed border-outline bg-surface-raised active:opacity-70">
            <Feather name="plus" size={15} color="#eef0f2" />
            <Text className="font-poppins text-[12.5px] font-semibold text-mist">
              Add section
            </Text>
          </Pressable>
        </View>
      ) : null}

      <TemplatePickerModal
        visible={templatePickerVisible}
        onClose={() => setTemplatePickerVisible(false)}
        onUseTemplate={(template) => {
          setDefinition({
            ...template.definition,
            templateId: template.id,
          });
          setTemplatePickerVisible(false);
        }}
        onStartFromScratch={() => {
          setDefinition(blankDefinition());
          setTemplatePickerVisible(false);
        }}
      />

      {fieldEditor ? (
        <FieldEditorModal
          key={fieldEditor.field?.id ?? `new-${fieldEditor.sectionId}`}
          visible
          sectionTitle={editingSection?.title ?? 'Application form'}
          initial={fieldEditor.field}
          onClose={() => setFieldEditor(null)}
          onSave={saveField}
        />
      ) : null}
    </View>
  );
}
