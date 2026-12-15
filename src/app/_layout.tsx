import { useFonts } from 'expo-font';
import { Redirect, Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { View } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BrandSplash } from '@/components/splash';
import { LoadingScreen } from '@/components/ui';
import { AuthProvider, useAuth } from '@/context/auth';
import { WorkspaceProvider, useWorkspace } from '@/context/workspace';
import { SWIT_COLORS, SWIT_PAPER_THEME } from '@/constants/theme';

import '../global.css';

// Keep the native splash up until JS and the custom fonts are ready.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore: already hidden or unsupported on this platform.
});

// Keep the root view behind the status bar in step with the light app screens.
SystemUI.setBackgroundColorAsync(SWIT_COLORS.carbon).catch(() => {
  // Ignore: unsupported on this platform.
});

function AppShell() {
  const {
    isLoading: authLoading,
    pendingVerificationEmail,
  } = useAuth();
  const { isLoading: workspaceLoading } = useWorkspace();
  const pathname = usePathname();

  if (authLoading || workspaceLoading) {
    return <LoadingScreen label="Loading your workspace…" />;
  }

  if (pendingVerificationEmail && pathname !== '/verify-email') {
    return <Redirect href="/verify-email" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

export function SuspenseFallback() {
  return <LoadingScreen label="Loading page…" />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts([
    {
      fontFamily: 'Poppins',
      fontDefinitions: [
        {
          path: require('../../assets/fonts/Poppins/Poppins-Regular.ttf'),
          weight: 400,
        },
        {
          path: require('../../assets/fonts/Poppins/Poppins-Medium.ttf'),
          weight: 500,
        },
        {
          path: require('../../assets/fonts/Poppins/Poppins-SemiBold.ttf'),
          weight: 600,
        },
        {
          path: require('../../assets/fonts/Poppins/Poppins-Bold.ttf'),
          weight: 700,
        },
        {
          path: require('../../assets/fonts/Poppins/Poppins-Italic.ttf'),
          weight: 400,
          style: 'italic',
        },
        {
          path: require('../../assets/fonts/Poppins/Poppins-BoldItalic.ttf'),
          weight: 700,
          style: 'italic',
        },
      ],
    },
    {
      fontFamily: 'PT Serif',
      fontDefinitions: [
        {
          path: require('../../assets/fonts/PT_Serif/PTSerif-Regular.ttf'),
          weight: 400,
        },
        {
          path: require('../../assets/fonts/PT_Serif/PTSerif-Bold.ttf'),
          weight: 700,
        },
        {
          path: require('../../assets/fonts/PT_Serif/PTSerif-Italic.ttf'),
          weight: 400,
          style: 'italic',
        },
        {
          path: require('../../assets/fonts/PT_Serif/PTSerif-BoldItalic.ttf'),
          weight: 700,
          style: 'italic',
        },
      ],
    },
    {
      fontFamily: 'Feather',
      fontDefinitions: [
        {
          path: require('@react-native-vector-icons/feather/fonts/Feather.ttf'),
        },
      ],
    },
    {
      fontFamily: 'FontAwesome',
      fontDefinitions: [
        {
          path: require('@react-native-vector-icons/fontawesome/fonts/FontAwesome.ttf'),
        },
      ],
    },
  ]);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {
        // Ignore: the splash may already be gone.
      });
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <PaperProvider theme={SWIT_PAPER_THEME}>
        <AuthProvider>
          <WorkspaceProvider>
            <View style={{ flex: 1, backgroundColor: SWIT_COLORS.carbon }}>
              <AppShell />
              <StatusBar style="light" />
              <BrandSplash />
            </View>
          </WorkspaceProvider>
        </AuthProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
