import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface StatTileProps {
  label: string;
  /** Usually <Money variant="title" />. */
  value: ReactNode;
  /** A small line under the value, e.g. "₹1,200 less than last month". */
  caption?: string;
}

export function StatTile({ label, value, caption }: StatTileProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        minWidth: 140,
        gap: spacing.xs,
        padding: spacing.lg,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      {value}
      {caption ? (
        <Text variant="caption" color="textMuted">
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
