import Feather, {
    type FeatherIconName,
} from '@react-native-vector-icons/feather';
import * as Haptics from 'expo-haptics';
import { useRef, useState, type PropsWithChildren } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
    type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TextField } from '@/components/ui';
import {
    EMPLOYMENT_TYPES,
    type EmploymentType,
    type Vacancy,
    type VacancyDraft,
} from '@/constants/workspace';

// Icons need raw hex values. Keep in sync with tailwind.config.
const COLORS = {
  carbon: '#101114',
  lime: '#c6f04a',
  steel: '#a3aab3',
  danger: '#b42318',
};

const EMPLOYMENT_TYPE_ICONS: Record<EmploymentType, FeatherIconName> = {
  'Full-time': 'briefcase',
  'Part-time': 'clock',
  Contract: 'file-text',
  Internship: 'book-open',
};

type FieldErrors = {
  title?: string;
  department?: string;
};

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
        <Text className="font-poppins text-[10px] text-steel">{hint}</Text>
      ) : null}
    </View>
  );
}

function FormSectionHeader({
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
      <View className="h-9 w-9 items-center justify-center rounded-full bg-surface-raised">
        <Feather name={icon} size={15} color="#eef0f2" />
      </View>
      <View className="flex-1">
        <Text className="font-poppins text-[13px] font-semibold text-mist">
          {title}
        </Text>
        <Text className="mt-0.5 font-pt-serif text-[11.5px] leading-[17px] text-steel">
          {detail}
        </Text>
      </View>
    </View>
  );
}

function PreviewChip({
  icon,
  label,
}: {
  icon: FeatherIconName;
  label: string;
}) {
  return (
    <View className="max-w-[220px] flex-row items-center gap-1.5 rounded-full bg-white/10 px-2 py-1">
      <Feather name={icon} size={10} color={COLORS.lime} />
      <Text
        numberOfLines={1}
        className="shrink font-poppins text-[10px] font-medium text-mist">
        {label}
      </Text>
    </View>
  );
}

function PreviewCard({
  title,
  department,
  location,
  type,
  salary,
  editing,
}: {
  title: string;
  department: string;
  location: string;
  type: EmploymentType;
  salary: string;
  editing: boolean;
}) {
  const hasTitle = title.trim().length > 0;
  const hasDepartment = department.trim().length > 0;
  const hasLocation = location.trim().length > 0;
  const hasSalary = salary.trim().length > 0;

  return (
    <View className="overflow-hidden rounded-[24px] border border-outline bg-surface-raised p-4">
      <View
        pointerEvents="none"
        className="absolute -right-12 -top-14 h-40 w-40 rounded-full bg-white/5"
      />

      <View className="flex-row items-center gap-3">
        <View className="h-9 w-9 items-center justify-center rounded-full bg-lime">
          <Feather
            name={editing ? 'edit-3' : 'briefcase'}
            size={16}
            color={COLORS.carbon}
          />
        </View>
        <View className="flex-1">
          <Text
            numberOfLines={1}
            className={`font-poppins text-[17px] font-bold tracking-[-0.3px] ${
              hasTitle ? 'text-white' : 'text-white/40'
            }`}>
            {title.trim() || 'Untitled role'}
          </Text>
          <Text
            numberOfLines={1}
            className={`mt-0.5 font-pt-serif text-[11.5px] ${
              hasDepartment || hasLocation ? 'text-mist/70' : 'text-mist/40'
            }`}>
            {department.trim() || 'Department'} · {location.trim() || 'Remote'}
          </Text>
        </View>
      </View>

      <View className="mt-2.5 flex-row flex-wrap gap-1.5">
        <PreviewChip icon={EMPLOYMENT_TYPE_ICONS[type]} label={type} />
        {hasSalary ? (
          <PreviewChip icon="credit-card" label={salary.trim()} />
        ) : null}
      </View>
    </View>
  );
}

function EmploymentTypeButton({
  option,
  active,
  onPress,
}: {
  option: EmploymentType;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={option}
      className={`h-[56px] flex-1 flex-row items-center gap-1.5 rounded-2xl border px-2.5 active:opacity-80 ${
        active ? 'border-electric bg-electric' : 'border-outline bg-surface'
      }`}>
      <View
        className={`h-7 w-7 items-center justify-center rounded-full ${
          active ? 'bg-lime' : 'bg-surface-raised'
        }`}>
        <Feather
          name={active ? 'check' : EMPLOYMENT_TYPE_ICONS[option]}
          size={12}
          color={active ? COLORS.carbon : '#eef0f2'}
        />
      </View>
      <Text
        numberOfLines={1}
        className={`shrink font-poppins text-[11px] font-semibold ${
          active ? 'text-white' : 'text-mist'
        }`}>
        {option}
      </Text>
    </Pressable>
  );
}

type Props = {
  initial: Vacancy | null;
  willPublish: boolean;
  onClose: () => void;
  onSubmit: (draft: VacancyDraft) => void;
};

export function VacancyFormModal({
  initial,
  willPublish,
  onClose,
  onSubmit,
}: Props) {
  const insets = useSafeAreaInsets();
  const titleInputRef = useRef<TextInputInstance>(null);
  const departmentInputRef = useRef<TextInputInstance>(null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [department, setDepartment] = useState(initial?.department ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [type, setType] = useState<EmploymentType>(initial?.type ?? 'Full-time');
  const [salary, setSalary] = useState(initial?.salary ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const isDirty = initial
    ? title !== initial.title ||
      department !== initial.department ||
      location !== initial.location ||
      type !== initial.type ||
      salary !== (initial.salary ?? '') ||
      description !== initial.description
    : title.trim() !== '' ||
      department.trim() !== '' ||
      location.trim() !== '' ||
      salary.trim() !== '' ||
      description.trim() !== '' ||
      type !== 'Full-time';

  const clearError = () => {
    if (error) {
      setError(null);
    }
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (errors.title) {
      setErrors((current) => ({ ...current, title: undefined }));
    }
    clearError();
  };

  const handleDepartmentChange = (value: string) => {
    setDepartment(value);
    if (errors.department) {
      setErrors((current) => ({ ...current, department: undefined }));
    }
    clearError();
  };

  const handleTypeChange = (option: EmploymentType) => {
    if (option === type) {
      return;
    }

    void Haptics.selectionAsync();
    setType(option);
    clearError();
  };

  const requestClose = () => {
    if (!isDirty) {
      onClose();
      return;
    }

    Alert.alert(
      'Discard changes?',
      'Your unsaved vacancy details will be lost.',
      [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: onClose },
      ],
    );
  };

  const submit = () => {
    const trimmedTitle = title.trim();
    const trimmedDepartment = department.trim();
    const nextErrors: FieldErrors = {};

    if (!trimmedTitle) {
      nextErrors.title =
        'Give the role a title so candidates know what they are applying for.';
    }

    if (!trimmedDepartment) {
      nextErrors.department =
        'Add a department to keep your vacancies organised.';
    }

    setErrors(nextErrors);

    if (nextErrors.title || nextErrors.department) {
      setError('Check the highlighted fields and try again.');

      if (nextErrors.title) {
        titleInputRef.current?.focus();
      } else {
        departmentInputRef.current?.focus();
      }

      return;
    }

    setError(null);

    onSubmit({
      title: trimmedTitle,
      department: trimmedDepartment,
      location: location.trim() || 'Remote',
      type,
      salary: salary.trim() || undefined,
      description: description.trim(),
    });

    onClose();
  };

  const submitLabel = initial
    ? 'Save changes'
    : willPublish
      ? 'Publish vacancy'
      : 'Save draft';
  const submitIcon: FeatherIconName = initial
    ? 'check'
    : willPublish
      ? 'send'
      : 'save';

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={requestClose}>
      <View className="flex-1 justify-end bg-carbon/40">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end">
          <View
            className="max-h-[94%] w-full max-w-[520px] self-center rounded-t-[36px] border-t border-outline bg-surface px-5 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 16) + 12 }}>
            <View className="mx-auto h-1.5 w-10 rounded-full bg-white/25" />

            <View className="mt-4 flex-row items-start justify-between gap-4">
              <View className="flex-1">
                <View className="flex-row items-center gap-2">
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-lime">
                    <Feather
                      name={initial ? 'edit-3' : 'plus'}
                      size={16}
                      color={COLORS.carbon}
                    />
                  </View>
                  <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[2.5px] text-steel">
                    {initial ? 'Update role' : 'Create a role'}
                  </Text>
                </View>
                <Text className="mt-2 font-poppins text-[24px] font-bold tracking-[-0.6px] text-mist">
                  {initial ? 'Edit vacancy' : 'New vacancy'}
                </Text>
                <Text className="mt-1 font-pt-serif text-[12.5px] leading-[18px] text-muted">
                  {initial
                    ? 'Keep the role details up to date.'
                    : 'Set the essentials now. You can refine the application form later.'}
                </Text>
              </View>

              <Pressable
                onPress={requestClose}
                accessibilityRole="button"
                accessibilityLabel="Close form"
                className="mt-1 h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline bg-surface active:opacity-70">
                <Feather name="x" size={18} color="#eef0f2" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              style={{ flexShrink: 1 }}
              className="mt-4"
              contentContainerStyle={{ paddingBottom: 8 }}>
              <View className="gap-3">
                <PreviewCard
                  title={title}
                  department={department}
                  location={location}
                  type={type}
                  salary={salary}
                  editing={Boolean(initial)}
                />

                <View className="rounded-[24px] border border-outline bg-surface p-4">
                  <FormSectionHeader
                    icon="briefcase"
                    title="Role basics"
                    detail="The essentials candidates see first."
                  />

                  <View className="mt-4 gap-4">
                    <View>
                      <FieldLabel required>Role title</FieldLabel>
                      <TextField
                        label="Role title, required"
                        placeholder="Senior Product Designer"
                        value={title}
                        onChangeText={handleTitleChange}
                        autoCapitalize="words"
                        icon="briefcase"
                        maxLength={120}
                        error={errors.title}
                        inputRef={titleInputRef}
                      />
                    </View>

                    <View>
                      <FieldLabel required>Department</FieldLabel>
                      <TextField
                        label="Department, required"
                        placeholder="Design"
                        value={department}
                        onChangeText={handleDepartmentChange}
                        autoCapitalize="words"
                        icon="grid"
                        maxLength={60}
                        error={errors.department}
                        inputRef={departmentInputRef}
                      />
                    </View>

                    <View>
                      <FieldLabel hint="Defaults to Remote">Location</FieldLabel>
                      <TextField
                        label="Location, defaults to Remote"
                        placeholder="Remote (EU)"
                        value={location}
                        onChangeText={(value) => {
                          setLocation(value);
                          clearError();
                        }}
                        autoCapitalize="words"
                        icon="map-pin"
                        maxLength={80}
                      />
                    </View>
                  </View>
                </View>

                <View className="rounded-[24px] border border-outline bg-surface p-4">
                  <FormSectionHeader
                    icon="clock"
                    title="Employment"
                    detail="Set the contract type and salary."
                  />

                  <View className="mt-4">
                    <FieldLabel>Contract type</FieldLabel>
                    <View className="gap-2">
                      <View className="flex-row gap-2">
                        {EMPLOYMENT_TYPES.slice(0, 2).map((option) => (
                          <EmploymentTypeButton
                            key={option}
                            option={option}
                            active={option === type}
                            onPress={() => handleTypeChange(option)}
                          />
                        ))}
                      </View>
                      <View className="flex-row gap-2">
                        {EMPLOYMENT_TYPES.slice(2).map((option) => (
                          <EmploymentTypeButton
                            key={option}
                            option={option}
                            active={option === type}
                            onPress={() => handleTypeChange(option)}
                          />
                        ))}
                      </View>
                    </View>
                  </View>

                  <View className="mt-4">
                    <FieldLabel hint="Optional">Salary</FieldLabel>
                    <TextField
                      label="Salary, optional"
                      placeholder="€70k – €90k"
                      value={salary}
                      onChangeText={(value) => {
                        setSalary(value);
                        clearError();
                      }}
                      icon="credit-card"
                      maxLength={60}
                    />
                  </View>
                </View>

                <View className="rounded-[24px] border border-outline bg-surface p-4">
                  <FormSectionHeader
                    icon="file-text"
                    title="About the role"
                    detail="A short paragraph is enough. You can expand it later."
                  />

                  <View className="mt-4">
                    <TextInput
                      value={description}
                      onChangeText={(value) => {
                        setDescription(value);
                        clearError();
                      }}
                      accessibilityLabel="About the role, optional"
                      placeholder="What will this person own? Who will they work with?"
                      placeholderTextColor={COLORS.steel}
                      selectionColor="#2547e8"
                      cursorColor="#2547e8"
                      multiline
                      maxLength={1200}
                      textAlignVertical="top"
                      className="min-h-[120px] rounded-2xl border border-outline bg-surface-raised px-4 py-3 font-poppins text-[14px] leading-[22px] text-mist"
                    />
                    <View className="mt-1.5 flex-row items-center justify-between px-1">
                      <Text className="font-poppins text-[10px] text-steel">
                        Optional
                      </Text>
                      <Text className="font-poppins text-[10px] text-steel">
                        {description.length}/1200
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View className="mt-4 border-t border-outline pt-4">
              {error ? (
                <View className="mb-3 flex-row items-start gap-2 rounded-2xl bg-[#3a2024] px-4 py-3">
                  <Feather
                    name="alert-circle"
                    size={14}
                    color={COLORS.danger}
                  />
                  <Text className="flex-1 font-poppins text-[11.5px] leading-[17px] text-[#ffb4ab]">
                    {error}
                  </Text>
                </View>
              ) : null}

              {!initial && !willPublish ? (
                <View className="mb-3 flex-row items-center gap-2 rounded-2xl bg-[#3d321a] px-3.5 py-2.5">
                  <Feather name="file-text" size={13} color="#f5d9a6" />
                  <Text className="flex-1 font-pt-serif text-[11px] leading-[16px] text-[#f5d9a6]">
                    Saved as a draft. Publish when your plan has a free slot.
                  </Text>
                </View>
              ) : null}

              <Pressable
                onPress={submit}
                accessibilityRole="button"
                accessibilityLabel={submitLabel}
                className="h-[58px] flex-row items-center justify-center gap-2 rounded-full bg-electric active:opacity-90">
                <Feather name={submitIcon} size={16} color="#ffffff" />
                <Text className="font-poppins text-[15px] font-semibold text-white">
                  {submitLabel}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
