import Feather from '@react-native-vector-icons/feather';
import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { Pressable, Text, View } from 'react-native';

import { AuthScreen } from '@/components/auth';
import { LoadingScreen, PrimaryButton, TextField } from '@/components/ui';
import { AuthFlowError, useAuth } from '@/context/auth';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = {
  email?: string;
  password?: string;
};

export default function LoginScreen() {
  const { user, isLoading, pendingVerificationEmail, signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const passwordRef = useRef<TextInputInstance>(null);

  if (isLoading) return <LoadingScreen label="Loading your account…" />;
  if (user) return <Redirect href="/workspace-setup" />;
  if (pendingVerificationEmail) return <Redirect href="/verify-email" />;

  const handleSubmit = async () => {
    if (submitting) return;

    const nextErrors: FieldErrors = {};

    if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Enter your password.';
    }

    setErrors(nextErrors);
    setFormError(null);

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      await signIn(email, password);
      router.replace('/workspace-setup');
    } catch (error) {
      if (
        error instanceof AuthFlowError &&
        error.kind === 'verification-required'
      ) {
        router.replace('/verify-email');
        return;
      }
      setFormError(
        error instanceof Error ? error.message : 'Could not sign you in.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScreen
      title="Welcome back"
      emphasis="your hiring starts here"
      description="Sign in to manage vacancies, applicants, and your team in one place."
      footer={
        <View className="flex-row flex-wrap items-center justify-center gap-1 rounded-2xl border border-outline bg-surface px-4 py-4">
          <Text className="font-pt-serif text-[14px] text-steel">
            New to Swit?
          </Text>
          <Pressable
            onPress={() => router.replace('/signup')}
            accessibilityRole="link"
            hitSlop={8}
            className="active:opacity-60">
            <Text className="font-poppins text-[13px] font-semibold text-lime underline">
              Create an account
            </Text>
          </Pressable>
        </View>
      }>
      <View className="gap-5">
        <View className="gap-4">
          <View className="gap-2">
            <Text className="px-1 font-poppins text-[12px] font-medium text-mist">
              Email address
            </Text>
            <TextField
              icon="mail"
              label="Email address"
              placeholder="you@company.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              textContentType="emailAddress"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
              error={errors.email}
              editable={!submitting}
            />
          </View>

          <View className="gap-2">
            <Text className="px-1 font-poppins text-[12px] font-medium text-mist">
              Password
            </Text>
            <TextField
              inputRef={passwordRef}
              icon="lock"
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              isPassword
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={handleSubmit}
              error={errors.password}
              editable={!submitting}
            />
          </View>

          {formError ? (
            <View
              accessibilityRole="alert"
              className="rounded-2xl border border-[#71383e] bg-[#351f23] px-4 py-3">
              <View className="flex-row items-start gap-2">
                <Feather name="alert-circle" size={16} color="#ffb4ab" />
                <Text className="flex-1 font-poppins text-[12px] leading-[18px] text-[#ffb4ab]">
                  {formError}
                </Text>
              </View>
            </View>
          ) : null}

          <PrimaryButton
            label="Sign in"
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
          />
        </View>
      </View>
    </AuthScreen>
  );
}
