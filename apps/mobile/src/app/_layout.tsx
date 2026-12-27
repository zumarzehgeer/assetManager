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

import { THEME, useDatabaseSetup, useSetting } from '@/db';
import {
  AccountPrompts,
  AccountProvider,
  UpdateRequiredScreen,
  useAccount,
} from '@/features/account';
import { BillingProvider, useBilling } from '@/features/billing';
import { AppLock } from '@/features/lock';
import { removeOldExports } from '@/features/settings';
import { fontAssets, headerOptions, navigationTheme, reportError, startMonitoring } from '@/shell';
import { ThemeProvider, useTheme } from '@/theme';
import { ErrorScreen, ToastProvider } from '@/ui';

startMonitoring();
void SplashScreen.preventAutoHideAsync();

/** Any crash inside a screen lands here instead of closing the app. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  // A failure during startup happens while the splash screen is still up.
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <ThemeProvider>
      <ErrorScreen onRetry={retry} />
    </ThemeProvider>
  );
}

/** Tells the store whose purchases these are, once that is known. */
function BillingIdentity() {
  const { signedIn, userId, accountDeleted } = useAccount();
  const { identify } = useBilling();
  useEffect(() => {
    // Not while the saved sign-in is still being read. The ID is on the phone, so this doesn't
    // depend on reaching our server.
    if (userId) identify(userId);
    else if (signedIn === false) identify(null, accountDeleted);
  }, [signedIn, userId, accountDeleted, identify]);
  return null;
}

function RootNavigator() {
  const { scheme, colors } = useTheme();
  const navTheme = useMemo(() => navigationTheme(scheme, colors), [scheme, colors]);
  const { updateRequired } = useAccount();

  if (updateRequired) return <UpdateRequiredScreen />;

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
          <Stack.Screen name="recurring" options={{ title: 'Recurring' }} />
          <Stack.Screen name="recurring-form" options={{ title: 'Repeating entry' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
          <Stack.Screen name="sign-up" options={{ title: 'Create account' }} />
          <Stack.Screen name="verify-email" options={{ title: 'Confirm email' }} />
          <Stack.Screen name="reset-password" options={{ title: 'Reset password' }} />
          <Stack.Screen name="change-password" options={{ title: 'Change password' }} />
          <Stack.Screen name="delete-account" options={{ title: 'Delete account' }} />
          <Stack.Screen name="paywall" options={{ title: 'Pro' }} />
          <Stack.Screen name="design-system" options={{ title: 'Design system' }} />
          <Stack.Screen name="preview-home" options={{ title: 'Home preview' }} />
          <Stack.Screen name="database" options={{ title: 'Database check' }} />
        </Stack>
        <AccountPrompts />
      </ToastProvider>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  const databaseReady = useDatabaseSetup();
  // If the fonts fail, carry on with system fonts.
  const ready = databaseReady && (fontsLoaded || fontError !== null);

  // Keep the splash screen up until the database and fonts are ready.
  if (!ready) return null;

  return <App />;
}

/** Everything that needs the database, so it is only drawn once that is ready. */
function App() {
  const theme = useSetting(THEME);

  useEffect(removeOldExports, []);

  useEffect(() => {
    if (theme !== undefined) void SplashScreen.hideAsync();
  }, [theme]);

  if (theme === undefined) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider initialPreference={theme === 'light' || theme === 'dark' ? theme : 'system'}>
        <AccountProvider>
          <BillingProvider>
            <BillingIdentity />
            <AppLock>
              <RootNavigator />
            </AppLock>
          </BillingProvider>
        </AccountProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
