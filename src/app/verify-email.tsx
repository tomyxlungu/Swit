import Feather from '@react-native-vector-icons/feather';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { AuthScreen } from '@/components/auth';
import { PrimaryButton } from '@/components/ui';
import {
  AuthFlowError,
  SIGNUP_RESEND_COOLDOWN_MS,
  useAuth,
} from '@/context/auth';

function remainingCooldownSeconds(
  requestedAt: number | null,
  now = Date.now(),
): number {
  if (requestedAt === null) return 0;

  return Math.max(
    0,
    Math.ceil((SIGNUP_RESEND_COOLDOWN_MS - (now - requestedAt)) / 1000),
  );
}

export default function VerifyEmailScreen() {
  const {
    user,
    pendingVerificationEmail,
    signupCodeRequestedAt,
    verifySignupOtp,
    resendSignupOtp,
    cancelSignupVerification,
  } = useAuth();
  const [code, setCode] = useState('');
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [, setCooldownTick] = useState(0);
  const resendInFlight = useRef(false);

  const cooldownSeconds = remainingCooldownSeconds(signupCodeRequestedAt);
  const isCoolingDown = cooldownSeconds > 0;
  const resendDisabled = isResending || isVerifying || isCoolingDown;

  // Re-render once a second while the resend cooldown counts down.
  useEffect(() => {
    if (!isCoolingDown) return;

    const timer = setInterval(() => setCooldownTick((tick) => tick + 1), 1000);
    return () => clearInterval(timer);
  }, [isCoolingDown]);

  if (user) return <Redirect href="/workspace-setup" />;
  if (!pendingVerificationEmail) return <Redirect href="/login" />;

  const handleVerify = async () => {
    if (isVerifying) return;

    setVerificationError(null);
    setIsVerifying(true);
    try {
      await verifySignupOtp(code);
      router.replace('/workspace-setup');
    } catch (error) {
      setVerificationError(
        error instanceof AuthFlowError
          ? error.message
          : 'Could not verify the code. Please try again.',
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    // The ref closes the gap before React re-renders, so a double tap cannot
    // ask Supabase for two emails.
    if (resendInFlight.current || isResending || isCoolingDown) return;

    resendInFlight.current = true;
    setResendError(null);
    setResendNotice(null);
    setIsResending(true);
    try {
      await resendSignupOtp();
      setCode('');
      setResendNotice(
        'A new code has been requested. It can take a few minutes to arrive.',
      );
    } catch (error) {
      setResendError(
        error instanceof AuthFlowError
          ? error.message
          : 'Could not resend the code. Please try again.',
      );
    } finally {
      resendInFlight.current = false;
      setIsResending(false);
    }
  };

  const handleSwitchAccount = async () => {
    if (isSwitchingAccount) return;

    setResendError(null);
    setIsSwitchingAccount(true);
    try {
      await cancelSignupVerification();
      router.replace('/login');
    } catch (error) {
      setResendError(
        error instanceof AuthFlowError
          ? error.message
          : 'Could not switch accounts. Please try again.',
      );
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  const resendLabel = isResending
    ? 'Sending…'
    : isCoolingDown
      ? `Resend in ${cooldownSeconds}s`
      : 'Resend code';

  return (
    <AuthScreen
      title="Verify your email"
      emphasis="one quick step to go"
      description="Enter your six-digit code, or request a new one if the earlier email did not arrive. If you already verified this account, sign in instead."
      footer={
        <Pressable
          onPress={() => void handleSwitchAccount()}
          disabled={isVerifying || isResending || isSwitchingAccount}
          accessibilityRole="link"
          accessibilityState={{ disabled: isVerifying || isResending || isSwitchingAccount }}
          hitSlop={8}
          className="items-center py-3 active:opacity-70">
          <Text className="font-poppins text-[13px] font-semibold text-lime underline">
            {isSwitchingAccount
              ? 'Opening sign in…'
              : 'Already confirmed? Sign in'}
          </Text>
        </Pressable>
      }>
      <View className="gap-5">
        <View className="flex-row items-center gap-3 rounded-2xl border border-outline bg-surface-raised px-4 py-3">
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-electric/15">
            <Feather name="mail" size={18} color="#8ca0ff" />
          </View>
          <View className="flex-1">
            <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[1.1px] text-muted">
              Verification for
            </Text>
            <Text
              numberOfLines={1}
              className="mt-0.5 font-poppins text-[13px] font-medium text-mist">
              {pendingVerificationEmail}
            </Text>
          </View>
        </View>

        <View className="gap-2">
          <Text className="px-1 font-poppins text-[12px] font-medium text-mist">
            Six-digit code
          </Text>
          <View
            className={`h-[62px] flex-row items-center rounded-[16px] border bg-surface px-4 ${
              verificationError ? 'border-[#c0262d]' : 'border-outline'
            }`}>
            <Feather name="key" size={18} color="#a3aab3" />
            <TextInput
              accessibilityLabel="Six-digit email verification code"
              value={code}
              onChangeText={(value) => {
                setCode(value.replace(/\D/g, '').slice(0, 6));
                setVerificationError(null);
              }}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={6}
              placeholder="000000"
              placeholderTextColor="#68707a"
              selectionColor="#2547e8"
              cursorColor="#2547e8"
              underlineColorAndroid="transparent"
              accessibilityHint="Enter the six-digit code sent to your email"
              className="ml-3 h-[58px] flex-1 font-poppins text-[24px] font-semibold tracking-[8px] text-mist"
            />
          </View>
          {verificationError ? (
            <Text
              accessibilityRole="alert"
              className="px-3 font-poppins text-[12px] leading-[18px] text-[#ffb4ab]">
              {verificationError}
            </Text>
          ) : null}
        </View>

        <PrimaryButton
          label="Verify email"
          onPress={() => void handleVerify()}
          loading={isVerifying}
          disabled={isVerifying || isResending || code.length !== 6}
        />

        <View className="h-px bg-outline" />

        <View className="flex-row flex-wrap items-center justify-center gap-1">
          <Text className="font-pt-serif text-[12px] text-muted">
            Didn’t receive the email?
          </Text>
          <Pressable
            onPress={() => void handleResend()}
            disabled={resendDisabled}
            accessibilityRole="button"
            accessibilityLabel={resendLabel}
            accessibilityState={{ disabled: resendDisabled, busy: isResending }}
            hitSlop={8}
            className={resendDisabled ? 'opacity-60' : 'active:opacity-70'}>
            <Text className="font-poppins text-[12px] font-semibold text-lime">
              {resendLabel}
            </Text>
          </Pressable>
        </View>

        {resendNotice ? (
          <Text
            accessibilityRole="alert"
            className="text-center font-poppins text-[12px] leading-[18px] text-lime">
            {resendNotice}
          </Text>
        ) : null}
        {resendError ? (
          <Text
            accessibilityRole="alert"
            className="text-center font-poppins text-[12px] leading-[18px] text-[#ffb4ab]">
            {resendError}
          </Text>
        ) : null}
      </View>
    </AuthScreen>
  );
}
