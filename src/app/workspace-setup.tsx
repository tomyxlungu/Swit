import { Redirect } from 'expo-router';

import { LoadingScreen } from '@/components/ui';
import { useAuth } from '@/context/auth';

export default function WorkspaceSetupScreen() {
  const { user, isLoading, hasOnboarded } = useAuth();

  if (isLoading) return <LoadingScreen label="Loading your account…" />;
  if (!user) return <Redirect href="/login" />;
  if (hasOnboarded) return <Redirect href="/home" />;

  return <Redirect href="/onboarding" />;
}
