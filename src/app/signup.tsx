import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { Pressable, Text, View } from 'react-native';
import Feather from '@react-native-vector-icons/feather';

import { AuthScreen } from '@/components/auth';
import { LoadingScreen, PrimaryButton, TextField } from '@/components/ui';
import { useAuth } from '@/context/auth';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;

type FieldErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export default function SignUpScreen() {
  const { user, isLoading, pendingVerificationEmail, signUp } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);

  if (isLoading) return <LoadingScreen label="Loading your account…" />;
  if (user) return <Redirect href="/workspace-setup" />;
  if (pendingVerificationEmail) return <Redirect href="/verify-email" />;

  const handleSubmit = async () => {
    if (submitting) return;

    const nextErrors: FieldErrors = {};

    if (name.trim().length < 2) {
      nextErrors.name = 'Enter your full name.';
    }

    if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (password.length < PASSWORD_MIN_LENGTH) {
      nextErrors.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
    }

    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    setFormError(null);

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      const result = await signUp({ name, email, password });
      if (result.outcome === 'verification-required') {
        router.replace('/verify-email');
        return;
      }
      if (result.outcome === 'already-registered') {
        // Supabase returns this for an email that already has a confirmed
        // account, and sends no email, so keep the user off the code screen.
        // The wording gives the next step without stating that an account exists.
        setFormError(
          'This email is already linked to an account. Sign in to continue; if it still needs verification, you’ll be prompted to verify it.',
        );
        return;
      }
      router.replace('/workspace-setup');
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not create your account.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScreen
      title="Create your account"
      emphasis="build a better hiring flow"
      description="Get your team, vacancies, and applicants organized from day one."
      footer={
        <View className="flex-row flex-wrap items-center justify-center gap-1 rounded-2xl border border-outline bg-surface px-4 py-4">
          <Text className="font-pt-serif text-[14px] text-steel">
            Already have an account?
          </Text>
          <Pressable
            onPress={() => router.replace('/login')}
            accessibilityRole="link"
            hitSlop={8}
            className="active:opacity-60">
            <Text className="font-poppins text-[13px] font-semibold text-lime underline">
              Sign in
            </Text>
          </Pressable>
        </View>
      }>
      <View className="gap-5">
        <View className="gap-4">
          <View className="gap-2">
            <Text className="px-1 font-poppins text-[12px] font-medium text-mist">
              Full name
            </Text>
            <TextField
              icon="user"
              label="Full name"
              placeholder="Your name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoComplete="name"
              autoCorrect={false}
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
              error={errors.name}
              editable={!submitting}
            />
          </View>

          <View className="gap-2">
            <Text className="px-1 font-poppins text-[12px] font-medium text-mist">
              Email address
            </Text>
            <TextField
              inputRef={emailRef}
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
              placeholder="Create a password"
              value={password}
              onChangeText={setPassword}
              isPassword
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
              error={errors.password}
              editable={!submitting}
            />
            <Text className="px-1 font-pt-serif text-[11px] leading-[16px] text-muted">
              Use at least 8 characters. You can show or hide your password.
            </Text>
          </View>

          <View className="gap-2">
            <Text className="px-1 font-poppins text-[12px] font-medium text-mist">
              Confirm password
            </Text>
            <TextField
              inputRef={confirmPasswordRef}
              icon="lock"
              label="Confirm password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              isPassword
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={handleSubmit}
              error={errors.confirmPassword}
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
            label="Sign up"
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
          />
        </View>
      </View>
    </AuthScreen>
  );
}
