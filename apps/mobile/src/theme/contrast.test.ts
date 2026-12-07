import { colors, type ColorTokens } from './tokens';

/** WCAG 2.x relative luminance of a #RRGGBB colour. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

type Pair = [foreground: keyof ColorTokens, background: keyof ColorTokens];

const TEXT_COLOURS = [
  'text',
  'textMuted',
  'accent',
  'positive',
  'negative',
  'warning',
  'info',
] as const;
const BACKGROUNDS = ['bg', 'surface', 'surfaceRaised'] as const;

const PAIRS: Pair[] = [
  ...TEXT_COLOURS.flatMap((fg) => BACKGROUNDS.map((bg): Pair => [fg, bg])),
  ['onAccent', 'accent'], // primary button, FAB
  ['accent', 'accentSoft'], // selected chip
  ['textMuted', 'border'], // unselected segment
  ['bg', 'text'], // toast message
];

describe.each(['light', 'dark'] as const)('%s theme contrast (WCAG AA)', (scheme) => {
  it.each(PAIRS)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrast(colors[scheme][fg], colors[scheme][bg])).toBeGreaterThanOrEqual(4.5);
  });
});
