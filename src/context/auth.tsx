import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  isAuthRetryableFetchError,
  type User as SupabaseUser,
} from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
};

export type AuthFailureKind =
  | 'invalid-code'
  | 'expired-code'
  | 'verification-required'
  | 'email-not-authorized'
  | 'rate-limited'
  | 'network'
  | 'resend-failed'
  | 'general';

export class AuthFlowError extends Error {
  constructor(
    message: string,
    readonly kind: AuthFailureKind = 'general',
    /** Supabase Auth error code, when the failure came from the Auth API. */
    readonly code: string | null = null,
    /** HTTP status from Supabase Auth (0 when the request never completed). */
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'AuthFlowError';
  }
}

export type SignUpInput = {
  name: string;
  email: string;
  password: string;
};

export type SignUpResult =
  | { outcome: 'verification-required' }
  | { outcome: 'signed-in' }
  | { outcome: 'already-registered' };

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  authError: string | null;
  pendingVerificationEmail: string | null;
  /** When Supabase last accepted a request for a signup code, in ms. */
  signupCodeRequestedAt: number | null;
  hasOnboarded: boolean;
  workspaceSetupRequired: boolean;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signUp: (input: SignUpInput) => Promise<SignUpResult>;
  verifySignupOtp: (token: string) => Promise<void>;
  resendSignupOtp: () => Promise<void>;
  cancelSignupVerification: () => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
};

const ONBOARDED_KEY = 'swit.auth.onboarded';
const PENDING_VERIFICATION_EMAIL_KEY = 'swit.auth.pending-verification-email';

/** Supabase allows one signup confirmation request per address every 60 seconds. */
export const SIGNUP_RESEND_COOLDOWN_MS = 60_000;

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSupabaseUser(user: SupabaseUser): AuthUser {
  const fullName = user.user_metadata?.full_name;
  const metadataName = user.user_metadata?.name;
  const name =
    (typeof fullName === 'string' && fullName.trim()) ||
    (typeof metadataName === 'string' && metadataName.trim()) ||
    user.email?.split('@')[0] ||
    'Recruiter';

  return {
    id: user.id,
    name,
    email: user.email ?? '',
  };
}

function isEmailVerified(user: SupabaseUser): boolean {
  // `confirmed_at` is a legacy, generic confirmation field. Swit requires
  // proof that this email address itself was confirmed.
  return Boolean(user.email_confirmed_at);
}

/**
 * With "Confirm email" on, Supabase answers a sign-up for an email that already
 * belongs to a confirmed account with a fake user that has no identities. It
 * sends no email and does this on purpose, to hide which emails are registered.
 */
function isObfuscatedSignUpUser(user: SupabaseUser): boolean {
  return Array.isArray(user.identities) && user.identities.length === 0;
}

type AuthOperation =
  | 'sign-in'
  | 'sign-up'
  | 'resend'
  | 'verify-otp'
  | 'sign-out'
  | 'session';

type SupabaseFailure = {
  code: string;
  status: number | null;
  message: string;
};

const NETWORK_FAILURE_MESSAGE =
  'Could not reach the authentication service. Check your connection and try again.';

/** Messages for Supabase Auth error codes. Matched by code, before anything else. */
const CODE_FAILURES: Partial<
  Record<string, { message: string; kind?: AuthFailureKind }>
> = {
  email_address_not_authorized: {
    message:
      'No verification email was sent. This project uses Supabase\'s default email service, which only delivers to addresses on your Supabase team. Use a team member\'s address or configure a custom SMTP provider.',
    kind: 'email-not-authorized',
  },
  over_email_send_rate_limit: {
    message:
      'Too many verification emails have been sent recently, so no new code was requested. Supabase\'s default email service allows 2 per hour for the whole project. Wait up to an hour before trying again.',
    kind: 'rate-limited',
  },
  over_request_rate_limit: {
    message:
      'Too many requests were sent from this network. Wait a few minutes and try again.',
    kind: 'rate-limited',
  },
  email_address_invalid: {
    message: 'This email address cannot be used to sign up. Use a different address.',
  },
  email_exists: {
    message: 'An account with this email already exists. Try signing in.',
  },
  signup_disabled: {
    message: 'New account creation is currently unavailable.',
  },
  email_provider_disabled: {
    message: 'Sign-up with email is currently unavailable.',
  },
  user_banned: {
    message: 'This account has been suspended.',
  },
};

function readSupabaseFailure(error: unknown): SupabaseFailure | null {
  if (typeof error !== 'object' || error === null) return null;

  return {
    code: 'code' in error && typeof error.code === 'string' ? error.code : '',
    status: 'status' in error && typeof error.status === 'number' ? error.status : null,
    message: 'message' in error && typeof error.message === 'string'
      ? error.message.toLowerCase()
      : '',
  };
}

function mapAuthFailure(
  error: unknown,
  fallback: string,
  operation: AuthOperation,
): AuthFlowError {
  const failure = readSupabaseFailure(error);

  // supabase-js reports offline, DNS and timeout failures as
  // AuthRetryableFetchError with status 0, which is not a TypeError.
  const isNetworkFailure =
    error instanceof TypeError ||
    (isAuthRetryableFetchError(error) && !failure?.status) ||
    failure?.code === 'request_timeout';

  if (isNetworkFailure) {
    return new AuthFlowError(
      NETWORK_FAILURE_MESSAGE,
      'network',
      failure?.code ?? null,
      failure?.status ?? null,
    );
  }

  if (failure) {
    const known = CODE_FAILURES[failure.code];
    if (known) {
      return new AuthFlowError(
        known.message,
        known.kind ?? 'general',
        failure.code,
        failure.status,
      );
    }

    if (operation === 'verify-otp') {
      if (
        failure.code === 'otp_expired' ||
        failure.code === 'token_expired' ||
        failure.message.includes('expired')
      ) {
        return new AuthFlowError(
          'This code has expired. Request a new code and try again.',
          'expired-code',
          failure.code,
          failure.status,
        );
      }

      if (
        failure.code === 'invalid_otp' ||
        failure.code === 'validation_failed' ||
        failure.message.includes('invalid') ||
        failure.message.includes('token has expired or is invalid')
      ) {
        return new AuthFlowError(
          'That code is not valid. Check the six digits and try again.',
          'invalid-code',
          failure.code,
          failure.status,
        );
      }
    }

    // Auth has no dedicated code for a resend on an already-verified account.
    if (operation === 'resend' && failure.message.includes('already confirmed')) {
      return new AuthFlowError(
        'This email is already verified. Use "Already confirmed? Sign in" below.',
        'general',
        failure.code,
        failure.status,
      );
    }

    switch (failure.code) {
      case 'invalid_credentials':
        return new AuthFlowError('Email or password is incorrect.');
      case 'email_not_confirmed':
        return new AuthFlowError(
          'Verify your email address to continue.',
          'verification-required',
        );
      case 'user_already_exists':
        return new AuthFlowError(
          'This email is already linked to an account. Continue to verification or sign in.',
          'general',
          failure.code,
          failure.status,
        );
      case 'weak_password':
        return new AuthFlowError('Choose a stronger password and try again.');
    }

    if (typeof failure.status === 'number' && failure.status >= 500) {
      // A 5xx from a sign-up or resend is nearly always the outgoing email
      // failing, for example because custom SMTP is misconfigured.
      return new AuthFlowError(
        operation === 'sign-up' || operation === 'resend'
          ? 'The verification email could not be sent because the email service failed. Try again in a few minutes. If this keeps happening, the project\'s SMTP settings need to be checked.'
          : 'Authentication is temporarily unavailable. Please try again later.',
        'general',
        failure.code,
        failure.status,
      );
    }
  }

  return new AuthFlowError(fallback);
}

function authFailure(
  error: unknown,
  fallback: string,
  operation: AuthOperation = 'session',
): AuthFlowError {
  if (error instanceof AuthFlowError) return error;

  const failure = mapAuthFailure(error, fallback, operation);

  if (__DEV__) {
    // Safe to debug with: operation, error code and HTTP status only. Never
    // messages, email addresses, passwords or tokens.
    console.info(`[auth] ${operation} failed`, {
      kind: failure.kind,
      code: failure.code,
      status: failure.status,
    });
  }

  return failure;
}

function readOnboardedRecord(raw: string | null): Record<string, boolean> {
  if (!raw) return {};

  try {
    const parsed: unknown = JSON.parse(raw);

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, boolean>;
    }
  } catch {
    return {};
  }

  return {};
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [onboarded, setOnboarded] = useState<Record<string, boolean>>({});
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [signupCodeRequestedAt, setSignupCodeRequestedAt] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const persistPendingEmail = useCallback(async (email: string | null) => {
    setPendingVerificationEmail(email);
    try {
      if (email) {
        await AsyncStorage.setItem(PENDING_VERIFICATION_EMAIL_KEY, email);
      } else {
        await AsyncStorage.removeItem(PENDING_VERIFICATION_EMAIL_KEY);
      }
    } catch (error) {
      console.warn('Could not save email-verification progress.', error);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let authEventReceived = false;
    let unsubscribe: (() => void) | undefined;

    async function hydrate() {
      try {
        const [onboardedRaw, pendingEmail] = await Promise.all([
          AsyncStorage.getItem(ONBOARDED_KEY),
          AsyncStorage.getItem(PENDING_VERIFICATION_EMAIL_KEY),
        ]);
        if (!active) return;

        setOnboarded(readOnboardedRecord(onboardedRaw));
        setPendingVerificationEmail(pendingEmail?.trim().toLowerCase() || null);
      } catch {
        if (active) {
          setOnboarded({});
          console.warn('Could not restore saved account progress.');
        }
      }

      if (!active) return;

      if (!isSupabaseConfigured) {
        setAuthError(
          'Authentication is unavailable because this app is not configured for Supabase.',
        );
        setIsLoading(false);
        return;
      }

      try {
        const supabase = getSupabaseClient();
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
          // INITIAL_SESSION is backed by local storage. Do not use its cached
          // user object to authorize the app; hydrate below with getUser().
          if (event === 'INITIAL_SESSION') return;

          authEventReceived = true;
          if (!active) return;

          const sessionUser = session?.user;
          if (sessionUser && isEmailVerified(sessionUser)) {
            setUser(mapSupabaseUser(sessionUser));
            setAuthError(null);
            void persistPendingEmail(null);
          } else {
            setUser(null);
            if (sessionUser?.email) {
              void persistPendingEmail(sessionUser.email.trim().toLowerCase());
            } else if (event === 'SIGNED_OUT') {
              void persistPendingEmail(null);
            }
          }
        });
        unsubscribe = () => data.subscription.unsubscribe();

        // getSession() is useful to see whether a token is present, but its
        // embedded user is cached client data. Fetch the user from Auth before
        // restoring any signed-in app state.
        const { data: sessionData, error } = await supabase.auth.getSession();
        if (!active) return;

        if (error) {
          setAuthError(
            authFailure(error, 'Could not restore your saved session.').message,
          );
        } else if (!authEventReceived && sessionData.session) {
          const {
            data: { user: serverUser },
            error: userError,
          } = await supabase.auth.getUser();
          if (!active) return;

          if (userError) {
            setUser(null);
            setAuthError(
              authFailure(userError, 'Could not verify your saved session.').message,
            );
          } else if (serverUser && isEmailVerified(serverUser)) {
            setUser(mapSupabaseUser(serverUser));
            setAuthError(null);
            await persistPendingEmail(null);
          } else if (serverUser?.email) {
            // Fail closed if Auth returns a session for an unverified email.
            // Clear only this device's session, then keep the email so the
            // person can request another verification code.
            setUser(null);
            const { error: signOutError } = await supabase.auth.signOut({
              scope: 'local',
            });
            if (signOutError && __DEV__) {
              console.warn('Could not clear an unverified local session.');
            }
            if (active) {
              await persistPendingEmail(serverUser.email.trim().toLowerCase());
            }
          } else {
            setUser(null);
          }
        } else if (!authEventReceived) {
          setUser(null);
        }
      } catch (error) {
        if (active) {
          setAuthError(
            authFailure(error, 'Could not restore your saved session.').message,
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void hydrate();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [persistPendingEmail]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!isSupabaseConfigured) {
        throw new AuthFlowError(
          'Authentication is unavailable because this app is not configured for Supabase.',
        );
      }

      const normalizedEmail = email.trim().toLowerCase();
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) throw error;
        if (!data.session || !data.user) {
          throw new AuthFlowError('No authenticated session was returned.');
        }
        if (!isEmailVerified(data.user)) {
          setUser(null);
          // A password sign-in should not create a session before email
          // confirmation. If Auth ever returns one, discard this device's
          // session before exposing the verification route.
          const { error: signOutError } = await supabase.auth.signOut({
            scope: 'local',
          });
          if (signOutError) {
            authFailure(
              signOutError,
              'Could not clear an unverified local session.',
              'sign-out',
            );
          }
          await persistPendingEmail(normalizedEmail);
          throw new AuthFlowError(
            'Verify your email address to continue.',
            'verification-required',
          );
        }

        const authenticatedUser = mapSupabaseUser(data.user);
        setAuthError(null);
        setUser(authenticatedUser);
        await persistPendingEmail(null);
        return authenticatedUser;
      } catch (error) {
        const safeError = authFailure(
          error,
          'Could not sign you in. Check your details and try again.',
          'sign-in',
        );
        if (safeError.kind === 'verification-required') {
          await persistPendingEmail(normalizedEmail);
        }
        throw safeError;
      }
    },
    [persistPendingEmail],
  );

  const signUp = useCallback(
    async ({
      name,
      email,
      password,
    }: SignUpInput): Promise<SignUpResult> => {
      if (!isSupabaseConfigured) {
        throw new AuthFlowError(
          'Authentication is unavailable because this app is not configured for Supabase.',
        );
      }

      const normalizedEmail = email.trim().toLowerCase();
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { data: { full_name: name.trim() } },
        });

        if (error) throw error;
        if (data.user && isObfuscatedSignUpUser(data.user)) {
          return { outcome: 'already-registered' };
        }
        if (!data.user) {
          throw new AuthFlowError(
            'Could not create your account. Please try again.',
          );
        }

        if (!data.session || !isEmailVerified(data.user)) {
          if (data.session) {
            // Never retain an Auth session for an unverified email, even if a
            // project setting or stale client state unexpectedly returns one.
            const { error: signOutError } = await supabase.auth.signOut({
              scope: 'local',
            });
            if (signOutError) {
              authFailure(
                signOutError,
                'Could not clear an unverified local session.',
                'sign-out',
              );
            }
          }
          // Auth accepted the sign-up and queued a confirmation email. That is
          // not proof of delivery, so the UI must not promise that one arrived.
          await persistPendingEmail(normalizedEmail);
          setUser(null);
          setSignupCodeRequestedAt(Date.now());
          return { outcome: 'verification-required' };
        }

        setUser(mapSupabaseUser(data.user));
        await persistPendingEmail(null);
        return { outcome: 'signed-in' };
      } catch (error) {
        const safeError = authFailure(
          error,
          'Could not create your account. Please try again.',
          'sign-up',
        );

        // A previous sign-up can create the Auth user even when its
        // confirmation email could not be delivered. Keep the same address
        // and let the user retry verification instead of requiring a new one.
        // Using the same screen for existing-account errors also avoids
        // revealing registration status through the UI.
        if (
          safeError.code === 'user_already_exists' ||
          safeError.code === 'email_exists'
        ) {
          await persistPendingEmail(normalizedEmail);
          setUser(null);
          setSignupCodeRequestedAt(null);
          return { outcome: 'verification-required' };
        }

        throw safeError;
      }
    },
    [persistPendingEmail],
  );

  const verifySignupOtp = useCallback(
    async (token: string) => {
      const email = pendingVerificationEmail;
      if (!email) {
        throw new AuthFlowError(
          'No pending email verification was found. Sign up or sign in again.',
        );
      }
      if (!/^\d{6}$/.test(token)) {
        throw new AuthFlowError(
          'Enter the six-digit code from your email.',
          'invalid-code',
        );
      }

      try {
        const { data, error } = await getSupabaseClient().auth.verifyOtp({
          email,
          token,
          type: 'signup',
        });
        if (error) throw error;
        if (!data.user || !data.session) {
          throw new AuthFlowError(
            'Verification did not create an authenticated session. Try signing in.',
          );
        }
        if (
          !isEmailVerified(data.user) ||
          data.session.user.id !== data.user.id
        ) {
          throw new AuthFlowError(
            'Email verification could not be confirmed. Please try again.',
          );
        }

        setUser(mapSupabaseUser(data.user));
        setAuthError(null);
        await persistPendingEmail(null);
      } catch (error) {
        throw authFailure(
          error,
          'Could not verify the code. Please try again.',
          'verify-otp',
        );
      }
    },
    [pendingVerificationEmail, persistPendingEmail],
  );

  const resendSignupOtp = useCallback(async () => {
    const email = pendingVerificationEmail;
    if (!email) {
      throw new AuthFlowError(
        'No pending email verification was found. Sign up again.',
        'resend-failed',
      );
    }

    try {
      const { error } = await getSupabaseClient().auth.resend({
        type: 'signup',
        email,
      });
      // A null error only means Auth accepted the request. It does not prove
      // the email was delivered, so the UI must not claim that it was.
      if (error) throw error;
    } catch (error) {
      throw authFailure(
        error,
        'Could not resend the code. Please wait a moment and try again.',
        'resend',
      );
    }

    setSignupCodeRequestedAt(Date.now());
  }, [pendingVerificationEmail]);

  const cancelSignupVerification = useCallback(async () => {
    if (isSupabaseConfigured) {
      try {
        const { error } = await getSupabaseClient().auth.signOut();
        if (error) throw error;
      } catch (error) {
        throw authFailure(
          error,
          'Could not switch accounts. Please try again.',
          'sign-out',
        );
      }
    }

    setUser(null);
    await persistPendingEmail(null);
  }, [persistPendingEmail]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setUser(null);
      await persistPendingEmail(null);
      return;
    }

    try {
      const { error } = await getSupabaseClient().auth.signOut();
      if (error) throw error;
      setUser(null);
      setAuthError(null);
      await persistPendingEmail(null);
    } catch (error) {
      throw authFailure(
        error,
        'Could not sign you out. Please try again.',
        'sign-out',
      );
    }
  }, [persistPendingEmail]);

  const completeOnboarding = useCallback(async () => {
    if (!user) return;

    const next = { ...onboarded, [user.id]: true };
    setOnboarded(next);
    await AsyncStorage.setItem(ONBOARDED_KEY, JSON.stringify(next));
  }, [onboarded, user]);

  const hasOnboarded = user ? Boolean(onboarded[user.id]) : false;
  const workspaceSetupRequired = user !== null && !hasOnboarded;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      authError,
      pendingVerificationEmail,
      signupCodeRequestedAt,
      hasOnboarded,
      workspaceSetupRequired,
      signIn,
      signUp,
      verifySignupOtp,
      resendSignupOtp,
      cancelSignupVerification,
      signOut,
      completeOnboarding,
    }),
    [
      user,
      isLoading,
      authError,
      pendingVerificationEmail,
      signupCodeRequestedAt,
      hasOnboarded,
      workspaceSetupRequired,
      signIn,
      signUp,
      verifySignupOtp,
      resendSignupOtp,
      cancelSignupVerification,
      signOut,
      completeOnboarding,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside an <AuthProvider>.');
  }

  return context;
}
