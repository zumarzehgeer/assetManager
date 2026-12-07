import { View } from 'react-native';

import { useTheme, type ColorTokens } from '@/theme';

import { Text } from '../primitives/Text';

export type BadgeTone = 'neutral' | 'positive' | 'negative' | 'warning' | 'info';

const toneColor: Record<BadgeTone, keyof ColorTokens> = {
  neutral: 'textMuted',
  positive: 'positive',
  negative: 'negative',
  warning: 'warning',
  info: 'info',
};

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
}

/** A small status label such as "Pending", "Pro" or "Not enough data". */
export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const { colors, radius, spacing } = useTheme();
  const color = colors[toneColor[tone]];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: color,
      }}
    >
      <Text variant="caption" style={{ color }}>
        {label}
      </Text>
    </View>
  );
}
