import { Platform, Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme, type ColorTokens, type TypeVariant } from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  color?: keyof ColorTokens;
  /** Tabular figures, so amounts line up in columns. */
  tabular?: boolean;
  align?: 'left' | 'center' | 'right';
}

/**
 * Large type is allowed to grow with the phone's font size, but less than body text,
 * so a 56 pt number at 200% does not push everything else off screen.
 */
const MAX_SCALE: Partial<Record<TypeVariant, number>> = { hero: 1.25, display: 1.3, title: 1.5 };

export function Text({
  variant = 'body',
  color = 'text',
  tabular = false,
  align,
  style,
  ...rest
}: TextProps) {
  const { colors, typography } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={MAX_SCALE[variant]}
      {...rest}
      style={[
        // Anek Latin has tall vertical metrics; Android's extra font padding pushes text low.
        Platform.OS === 'android' && { includeFontPadding: false },
        typography[variant],
        { color: colors[color] },
        tabular && { fontVariant: ['tabular-nums'] },
        align && { textAlign: align },
        style,
      ]}
    />
  );
}
