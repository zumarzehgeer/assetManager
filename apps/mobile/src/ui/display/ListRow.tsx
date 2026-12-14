import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { ICON_STROKE, MIN_TOUCH, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** How many lines the subtitle may take; one unless it holds figures that must not be cut. */
  subtitleLines?: number;
  icon?: LucideIcon;
  /** Right-hand content, usually <Money />. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Show a ">" when the row opens another screen. */
  chevron?: boolean;
  /** Draw a divider under the row. */
  divider?: boolean;
  accessibilityLabel?: string;
  /** Offered to screen readers as a "Delete" action, matching a swipe. */
  onDelete?: () => void;
}

export function ListRow({
  title,
  subtitle,
  subtitleLines = 1,
  icon: Icon,
  trailing,
  onPress,
  chevron = false,
  divider = false,
  accessibilityLabel,
  onDelete,
}: ListRowProps) {
  const { colors, spacing, radius } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={onDelete ? [{ name: 'delete', label: 'Delete' }] : undefined}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'delete') onDelete?.();
      }}
      style={({ pressed }) => ({
        minHeight: MIN_TOUCH + 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        backgroundColor: pressed ? colors.accentSoft : 'transparent',
        borderBottomWidth: divider ? 1 : 0,
        borderBottomColor: colors.border,
      })}
    >
      {Icon ? (
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: radius.full,
            backgroundColor: colors.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon size={18} strokeWidth={ICON_STROKE} color={colors.accent} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text variant="caption" color="textMuted" numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {chevron ? (
        <ChevronRight size={20} strokeWidth={ICON_STROKE} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}
