import type { LucideIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { ICON_STROKE, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface ChipProps {
  label: string;
  icon?: LucideIcon;
  selected?: boolean;
  onPress?: () => void;
}

export function Chip({ label, icon: Icon, selected = false, onPress }: ChipProps) {
  const { colors, radius, spacing } = useTheme();
  const fg = selected ? colors.accent : colors.text;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => ({
        minHeight: 40,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: selected ? colors.accent : colors.borderStrong,
        backgroundColor: selected ? colors.accentSoft : colors.surface,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {Icon ? <Icon size={16} strokeWidth={ICON_STROKE} color={fg} /> : null}
      <Text variant="label" style={{ color: fg }}>
        {label}
      </Text>
    </Pressable>
  );
}
