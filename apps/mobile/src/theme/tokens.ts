/**
 * Design tokens. The reasoning behind every value is in docs/DESIGN.md.
 *
 * Concept: a ledger written in pen. Blue pen = money in, red pen = money out,
 * pencil = an estimate, highlighter = needs your attention.
 */

export type ColorScheme = 'light' | 'dark';

export interface ColorTokens {
  /** Paper: the screen background. */
  bg: string;
  /** Slips of paper: grouped lists, sheets, the keypad. */
  surface: string;
  /** Dialogs and anything above a surface. */
  surfaceRaised: string;
  /** Ruled lines between rows (decorative). */
  border: string;
  /** Boundaries of controls you interact with: inputs, the switch track. At least 3:1. */
  borderStrong: string;
  /** Ink. */
  text: string;
  textMuted: string;
  /** Blue pen: the app's voice, primary actions. */
  accent: string;
  /** Text and icons on `accent`. */
  onAccent: string;
  /** Selected chips, unfilled tracks. */
  accentSoft: string;
  /** Blue pen: money in. */
  positive: string;
  /** Red pen: money out. */
  negative: string;
  /** Pencil: estimates and projections. */
  pencil: string;
  /** Highlighter: a background for "needs you". Put only `onHighlight` on it. */
  highlight: string;
  /** Ink on the highlighter: dark in both themes, like a real marker on paper. */
  onHighlight: string;
  /** Text that needs care when a highlight would be too loud. */
  warning: string;
  info: string;
  /** Dimmed backdrop behind sheets and dialogs. */
  overlay: string;
}

export const colors: Record<ColorScheme, ColorTokens> = {
  light: {
    bg: '#F3F4F8',
    surface: '#FFFFFF',
    surfaceRaised: '#FFFFFF',
    border: '#DCDFE8',
    borderStrong: '#7C829C',
    text: '#1B2240',
    textMuted: '#565E7C',
    accent: '#2443B8',
    onAccent: '#FFFFFF',
    accentSoft: '#E6EBFB',
    positive: '#2443B8',
    negative: '#B23F17',
    pencil: '#5F6372',
    highlight: '#FBE28A',
    onHighlight: '#1B2240',
    warning: '#7D5300',
    info: '#2443B8',
    overlay: 'rgba(27, 34, 64, 0.45)',
  },
  dark: {
    bg: '#0F1222',
    surface: '#181C30',
    surfaceRaised: '#20253B',
    border: '#2D3352',
    borderStrong: '#737B9E',
    text: '#E9ECF7',
    textMuted: '#A2A9C4',
    accent: '#93A6FF',
    onAccent: '#0F1222',
    accentSoft: '#222C58',
    positive: '#93A6FF',
    negative: '#FF9068',
    pencil: '#A5A9B8',
    highlight: '#E9C25A',
    onHighlight: '#1B2240',
    warning: '#F2CD5C',
    info: '#93A6FF',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
};

/** Anek Latin weights loaded in the root layout. Names must match the keys passed to useFonts. */
export const fontFamily = {
  regular: 'AnekLatin_400Regular',
  medium: 'AnekLatin_500Medium',
  semibold: 'AnekLatin_600SemiBold',
} as const;

export interface TypeStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

export const typography = {
  hero: { fontFamily: fontFamily.semibold, fontSize: 56, lineHeight: 60, letterSpacing: -1.5 },
  display: { fontFamily: fontFamily.semibold, fontSize: 40, lineHeight: 44, letterSpacing: -0.8 },
  title: { fontFamily: fontFamily.semibold, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  heading: { fontFamily: fontFamily.semibold, fontSize: 20, lineHeight: 26, letterSpacing: 0 },
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  label: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  caption: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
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

/** Radius follows hierarchy: controls < cards < sheets. */
export const radius = {
  control: 10,
  card: 16,
  sheet: 28,
  full: 999,
} as const;

export const motion = {
  fast: 150,
  normal: 200,
  slow: 250,
  /** The coverage stack filling on Home: the app's one ambient animation. */
  reveal: 700,
} as const;

/** Minimum touch target (accessibility rule: at least 48 dp). */
export const MIN_TOUCH = 48;

/** Lucide stroke width used everywhere. */
export const ICON_STROKE = 1.75;
