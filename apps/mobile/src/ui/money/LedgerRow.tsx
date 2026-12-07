import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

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
}

/** One line of a ledger: label left, amount right. Stack them on a <Card flush>. */
export function LedgerRow({ label, value, note, ruled = false, total = false }: LedgerRowProps) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        minHeight: 52,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        borderBottomWidth: ruled ? 1 : 0,
        borderBottomColor: colors.border,
      }}
    >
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
    </View>
  );
}
