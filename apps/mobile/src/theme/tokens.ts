/**
 * Design tokens (plan section 9.2). Every colour, size and space in the app comes from here.
 * Starting values: tune them while looking at the Design system screen on a real phone.
 */

export type ColorScheme = 'light' | 'dark';

export interface ColorTokens {
  /** Screen background. */
  bg: string;
  /** Cards, sheets, list backgrounds. */
  surface: string;
  /** Surfaces that sit above others: dialogs, toasts, the FAB. */
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  /** Brand colour, "earnings green". Also used for income. */
  accent: string;
  /** Text and icons placed on top of `accent`. */
  onAccent: string;
  /** Selected chips and soft highlights. */
  accentSoft: string;
  positive: string;
  /** Spending: a muted orange-red, calm rather than alarming. */
  negative: string;
  warning: string;
  info: string;
  /** Dimmed backdrop behind sheets and dialogs. */
  overlay: string;
}

export const colors: Record<ColorScheme, ColorTokens> = {
  light: {
    bg: '#F7F7F5',
    surface: '#FFFFFF',
    surfaceRaised: '#FFFFFF',
    border: '#E4E4E0',
    text: '#141615',
    textMuted: '#5F6562',
    accent: '#1F7A55',
    onAccent: '#FFFFFF',
    accentSoft: '#E2F0E9',
    positive: '#1F7A55',
    negative: '#B4471F',
    warning: '#A86A00',
    info: '#2D5DA8',
    overlay: 'rgba(20, 22, 21, 0.45)',
  },
  dark: {
    bg: '#0F1110',
    surface: '#181B1A',
    surfaceRaised: '#202423',
    border: '#2C312F',
    text: '#F2F3F1',
    textMuted: '#A3A9A6',
    accent: '#4CC38A',
    onAccent: '#0F1110',
    accentSoft: '#1C3A2D',
    positive: '#4CC38A',
    negative: '#F08A5D',
    warning: '#E6B450',
    info: '#7AA7F0',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
};

/** Inter weights loaded in the root layout. Names must match the keys passed to useFonts. */
export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
} as const;

export interface TypeStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
}

export const typography = {
  display: { fontFamily: fontFamily.semibold, fontSize: 40, lineHeight: 44 },
  title: { fontFamily: fontFamily.semibold, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 18 },
  caption: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof typography;

/** 4-point spacing scale. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  input: 8,
  card: 12,
  sheet: 20,
  full: 999,
} as const;

export const motion = {
  fast: 150,
  normal: 200,
  slow: 250,
} as const;

/** Minimum touch target (accessibility rule: at least 48 dp). */
export const MIN_TOUCH = 48;
