import type { ReactNode } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';

import { useTheme } from '@/theme';

export interface ScreenProps extends ScrollViewProps {
  children: ReactNode;
}

/** Scrollable screen body with the standard background and padding. */
export function Screen({ children, contentContainerStyle, ...rest }: ScreenProps) {
  const { colors, spacing } = useTheme();
  return (
    <ScrollView
      {...rest}
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[
        { padding: spacing.lg, paddingBottom: spacing.xxxl * 2, gap: spacing.md },
        contentContainerStyle,
      ]}
    >
      {children}
    </ScrollView>
  );
}
