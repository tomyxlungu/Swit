import Feather from '@react-native-vector-icons/feather';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';

import type { ApplicationSubmissionField } from '@/db';

const COLORS = {
  carbon: '#101114',
  electric: '#2547e8',
  limeDark: '#3f5200',
} as const;

type ContactType = 'email' | 'phone' | 'url';

function contactUri(type: ContactType, value: string) {
  const answer = value.trim();

  if (type === 'email') {
    return /^\S+@\S+\.\S+$/.test(answer) ? `mailto:${answer}` : null;
  }

  if (type === 'phone') {
    const normalized = answer.replace(/[^+\d]/g, '');
    return normalized.replace(/\D/g, '').length >= 3
      ? `tel:${normalized}`
      : null;
  }

  if (/^https?:\/\/\S+$/i.test(answer)) return answer;
  if (/^www\.\S+$/i.test(answer)) return `https://${answer}`;
  return null;
}

function contactTypeForField(
  field: ApplicationSubmissionField,
): ContactType | null {
  if (field.type === 'email') return 'email';
  if (field.type === 'phone') return 'phone';

  const answer = field.answer?.trim() ?? '';
  return /^(https?:\/\/|www\.)\S+$/i.test(answer) ? 'url' : null;
}

export function SubmittedAnswerActions({
  type,
  value,
}: {
  type: ContactType;
  value: string;
}) {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uri = contactUri(type, value);

  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  const copy = async () => {
    try {
      const saved = await Clipboard.setStringAsync(value.trim());
      if (!saved) throw new Error('Clipboard unavailable');

      setCopied(true);
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      Alert.alert('Could not copy', 'Please select and copy the answer instead.');
    }
  };

  const open = async () => {
    if (!uri) return;

    try {
      await Linking.openURL(uri);
    } catch {
      const label =
        type === 'email' ? 'email app' : type === 'phone' ? 'phone app' : 'link';
      Alert.alert('Could not open', `No ${label} is available for this answer.`);
    }
  };

  const action =
    type === 'email'
      ? { label: 'Send email', icon: 'mail' as const }
      : type === 'phone'
        ? { label: 'Call', icon: 'phone' as const }
        : { label: 'Open', icon: 'external-link' as const };

  return (
    <View className="mt-2 flex-row flex-wrap gap-2">
      {uri ? (
        <Pressable
          onPress={() => void open()}
          accessibilityRole="button"
          accessibilityLabel={`${action.label}: ${value}`}
          className="h-9 flex-row items-center gap-1.5 rounded-full border border-outline bg-surface-raised px-3 active:opacity-70">
          <Feather name={action.icon} size={12} color={COLORS.electric} />
          <Text className="font-poppins text-[10.5px] font-semibold text-mist">
            {action.label}
          </Text>
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => void copy()}
        accessibilityRole="button"
        accessibilityLabel={`Copy answer: ${value}`}
        className="h-9 flex-row items-center gap-1.5 rounded-full border border-outline bg-surface-raised px-3 active:opacity-70">
        <Feather
          name={copied ? 'check' : 'copy'}
          size={12}
          color={copied ? COLORS.limeDark : COLORS.carbon}
        />
        <Text className="font-poppins text-[10.5px] font-semibold text-mist">
          {copied ? 'Copied' : 'Copy'}
        </Text>
      </Pressable>
    </View>
  );
}

function choiceAnswers(field: ApplicationSubmissionField) {
  const answer = field.answer?.trim();
  if (!answer) return [];

  if (answer.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(answer);
      if (
        Array.isArray(parsed) &&
        parsed.every((value) => typeof value === 'string')
      ) {
        return parsed.filter((value) => value.trim().length > 0);
      }
    } catch {
      // Older submissions may store choices as plain delimited text.
    }
  }

  if (field.type === 'multi_choice') {
    return answer
      .split(/\s*(?:,|;|\n)\s*/)
      .filter((value) => value.length > 0);
  }

  return [answer];
}

/** Renders a stored answer without changing its underlying submitted value. */
export function ApplicationAnswer({
  field,
}: {
  field: ApplicationSubmissionField;
}) {
  const answer = field.answer?.trim();
  if (!answer) return null;

  if (field.type === 'single_choice' || field.type === 'multi_choice') {
    return (
      <View className="mt-2 flex-row flex-wrap gap-1.5">
        {choiceAnswers(field).map((option) => (
          <View
            key={option}
            className="rounded-full border border-outline bg-surface-raised px-3 py-1.5">
            <Text className="font-poppins text-[11.5px] font-medium text-mist">
              {option}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  const normalized = answer.toLowerCase();
  const displayAnswer =
    field.type === 'yes_no' && ['yes', 'true', '1'].includes(normalized)
      ? 'Yes'
      : field.type === 'yes_no' && ['no', 'false', '0'].includes(normalized)
        ? 'No'
        : answer;
  const contactType = contactTypeForField(field);

  return (
    <View>
      <Text
        selectable
        className={`mt-2 text-mist ${
          field.type === 'yes_no'
            ? 'font-poppins text-[13px] font-semibold'
            : 'font-pt-serif text-[13.5px] leading-[21px]'
        }`}>
        {displayAnswer}
      </Text>

      {contactType ? (
        <SubmittedAnswerActions type={contactType} value={answer} />
      ) : null}
    </View>
  );
}
