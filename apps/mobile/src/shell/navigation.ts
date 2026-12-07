import { DarkTheme, DefaultTheme, type Theme as NavigationTheme } from 'expo-router';

import { fontFamily, type ColorScheme, type ColorTokens } from '@/theme';

/** React Navigation's theme, built from ours so headers and backgrounds match the app. */
export function navigationTheme(scheme: ColorScheme, colors: ColorTokens): NavigationTheme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.negative,
    },
  };
}

/** Header styling shared by the root stack and the tabs: paper background, no shadow. */
export function headerOptions(colors: ColorTokens) {
  return {
    headerStyle: { backgroundColor: colors.bg },
    headerShadowVisible: false,
    headerTintColor: colors.text,
    headerTitleStyle: { fontFamily: fontFamily.semibold },
  } as const;
}
