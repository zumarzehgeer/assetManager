import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './Text';

export interface SectionHeaderProps {
  title: string;
  /** Optional right-hand content, e.g. a total or a "See all" button. */
  trailing?: ReactNode;
}

export function SectionHeader({ title, trailing }: SectionHeaderProps) {
  const { spacing } = useTheme();
  return (
    <View
      accessibilityRole="header"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: spacing.xl,
        paddingBottom: spacing.sm,
      }}
    >
      <Text variant="label" color="textMuted">
        {title.toUpperCase()}
      </Text>
      {trailing}
    </View>
  );
}
