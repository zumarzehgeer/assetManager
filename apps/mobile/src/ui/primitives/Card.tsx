import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme';

export interface CardProps extends ViewProps {
  /** Remove inner padding, e.g. for cards that hold list rows. */
  flush?: boolean;
}

export function Card({ flush = false, style, ...rest }: CardProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.card,
          padding: flush ? 0 : spacing.lg,
          overflow: 'hidden',
        },
        style,
      ]}
    />
  );
}
