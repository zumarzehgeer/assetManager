import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { ICON_STROKE, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface LedgerRowProps {
  label: string;
  /** Usually <Money variant="label" />. Right-aligned so amounts line up. */
  value: ReactNode;
  /** A short supporting line under the label. */
  note?: string;
  /** Draw a ruled line under the row. */
  ruled?: boolean;
  /** A total: the label is set in ink at heading weight. */
  total?: boolean;
  /** Makes the row open something, and shows a ">". */
  onPress?: () => void;
  /** Read instead of the row's parts when it can be pressed. */
  accessibilityLabel?: string;
  /** Leave the ">" space empty, so amounts line up with rows that have one. */
  inset?: boolean;
}

const CHEVRON = 20;

/** One line of a ledger: label left, amount right. Stack them on a <Card flush>. */
export function LedgerRow({
  label,
  value,
  note,
  ruled = false,
  total = false,
  onPress,
  accessibilityLabel,
  inset = false,
}: LedgerRowProps) {
  const { colors, spacing } = useTheme();
  const layout = (pressed: boolean) =>
    ({
      backgroundColor: pressed ? colors.accentSoft : 'transparent',
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 52,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: ruled ? 1 : 0,
      borderBottomColor: colors.border,
    }) as const;

  const parts = (
    <>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant={total ? 'heading' : 'body'} color={total ? 'text' : 'textMuted'}>
          {label}
        </Text>
        {note ? (
          <Text variant="caption" color="textMuted">
            {note}
          </Text>
        ) : null}
      </View>
      {value}
      {onPress ? (
        <ChevronRight size={CHEVRON} strokeWidth={ICON_STROKE} color={colors.textMuted} />
      ) : inset ? (
        <View style={{ width: CHEVRON }} />
      ) : null}
    </>
  );

  if (!onPress) return <View style={layout(false)}>{parts}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => layout(pressed)}
    >
      {parts}
    </Pressable>
  );
}
