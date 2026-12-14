import { useFonts } from 'expo-font';
import {
  Stack,
  ThemeProvider as NavigationThemeProvider,
  type ErrorBoundaryProps,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useDatabaseSetup } from '@/db';
import { fontAssets, headerOptions, navigationTheme } from '@/shell';
import { ThemeProvider, useTheme } from '@/theme';
import { ErrorScreen, ToastProvider } from '@/ui';

void SplashScreen.preventAutoHideAsync();

/** Any crash inside a screen lands here instead of closing the app. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  // A failure during startup happens while the splash screen is still up.
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  return (
    <ThemeProvider>
      <ErrorScreen onRetry={retry} />
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { scheme, colors } = useTheme();
  const navTheme = useMemo(() => navigationTheme(scheme, colors), [scheme, colors]);

  return (
    <NavigationThemeProvider value={navTheme}>
      <ToastProvider>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{ ...headerOptions(colors), contentStyle: { backgroundColor: colors.bg } }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="entry/[id]" options={{ title: 'Edit entry' }} />
          <Stack.Screen name="onboarding" options={{ title: 'Set up' }} />
          <Stack.Screen name="essentials" options={{ title: 'Essentials' }} />
          <Stack.Screen name="runway" options={{ title: 'Runway' }} />
          <Stack.Screen name="asset/[id]" options={{ title: 'Asset' }} />
          <Stack.Screen name="asset-form" options={{ title: 'Asset' }} />
          <Stack.Screen name="liabilities" options={{ title: 'Liabilities' }} />
          <Stack.Screen name="liability-form" options={{ title: 'Loan' }} />
          <Stack.Screen name="categories" options={{ title: 'Categories' }} />
          <Stack.Screen name="design-system" options={{ title: 'Design system' }} />
          <Stack.Screen name="preview-home" options={{ title: 'Home preview' }} />
          <Stack.Screen name="database" options={{ title: 'Database check' }} />
        </Stack>
      </ToastProvider>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  const databaseReady = useDatabaseSetup();
  // If the fonts fail, carry on with system fonts.
  const ready = databaseReady && (fontsLoaded || fontError !== null);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // Keep the splash screen up until the database and fonts are ready.
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
