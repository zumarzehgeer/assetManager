import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { ICON_STROKE, MIN_TOUCH, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface HighlightProps {
  /** What needs attention, e.g. "2 entries to confirm". */
  label: string;
  /** Optional detail, e.g. "Rent and salary are due today". */
  detail?: string;
  icon?: LucideIcon;
  onPress?: () => void;
}

/**
 * The highlighter: marks the one or two things that need you. Use sparingly; if
 * everything is highlighted, nothing is. Only `onHighlight` sits on it.
 */
export function Highlight({ label, detail, icon: Icon, onPress }: HighlightProps) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      style={({ pressed }) => ({
        minHeight: MIN_TOUCH + 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        borderRadius: radius.control,
        backgroundColor: colors.highlight,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {Icon ? <Icon size={20} strokeWidth={ICON_STROKE} color={colors.onHighlight} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" color="onHighlight">
          {label}
        </Text>
        {detail ? (
          <Text variant="caption" color="onHighlight">
            {detail}
          </Text>
        ) : null}
      </View>
      {onPress ? (
        <ChevronRight size={20} strokeWidth={ICON_STROKE} color={colors.onHighlight} />
      ) : null}
    </Pressable>
  );
}
