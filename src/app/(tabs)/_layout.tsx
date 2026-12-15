import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { FloatingTabBar } from '@/components/navigation';
import { LoadingScreen } from '@/components/ui';
import { useAuth } from '@/context/auth';

export function SuspenseFallback() {
  return <LoadingScreen label="Loading page…" />;
}

export default function TabsLayout() {
  const {
    user,
    isLoading,
    pendingVerificationEmail,
    workspaceSetupRequired,
  } = useAuth();

  if (isLoading) return <LoadingScreen label="Loading your account…" />;
  if (pendingVerificationEmail) return <Redirect href="/verify-email" />;
  if (!user) return <Redirect href="/login" />;
  if (workspaceSetupRequired) return <Redirect href="/workspace-setup" />;

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: '#101114' },
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
          height: 92,
        },
      }}
      tabBar={(props) => <FloatingTabBar {...props} />}>
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="vacancies" options={{ title: 'Vacancies' }} />
      <Tabs.Screen name="applicants" options={{ title: 'Applicants' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
