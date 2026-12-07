import { groupIndian } from '@asset-manager/core';
import { Delete } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { MIN_TOUCH, useTheme } from '@/theme';

import { applyKey, backspace, type KeypadKey } from './keypad';
import { Text } from './Text';

export interface AmountKeypadProps {
  /** The rupee text as typed, e.g. "450.5". Convert with parseRupeesToPaise from core. */
  value: string;
  onChange: (value: string) => void;
}

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['00', '0', '.'],
];

/** Shows typed text with Indian grouping: "100000.5" → "1,00,000.5". */
export function displayAmount(value: string): string {
  if (value === '') return '0';
  const [whole = '', fraction] = value.split('.');
  const grouped = groupIndian(whole === '' ? '0' : whole);
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/**
 * Number pad for entering amounts, with no system keyboard (plan 9.3).
 * Tap backspace to delete one character; long-press it to clear.
 */
export function AmountKeypad({ value, onChange }: AmountKeypadProps) {
  const { colors, spacing, radius } = useTheme();
  const shown = displayAmount(value);

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={styles.displayRow}>
        <Text
          variant="display"
          tabular
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ flex: 1 }}
          color={value === '' ? 'textMuted' : 'text'}
          accessibilityLiveRegion="polite"
          accessibilityLabel={`Amount: ${value === '' ? 'empty' : `${value} rupees`}`}
          testID="amount-display"
        >
          ₹{shown}
        </Text>
        <Pressable
          onPress={() => onChange(backspace(value))}
          onLongPress={() => onChange('')}
          disabled={value === ''}
          accessibilityRole="button"
          accessibilityLabel="Delete last digit"
          accessibilityHint="Long-press to clear the amount"
          hitSlop={8}
          style={({ pressed }) => [
            styles.backspace,
            { borderRadius: radius.full, opacity: value === '' ? 0.3 : pressed ? 0.6 : 1 },
          ]}
        >
          <Delete size={28} color={colors.text} />
        </Pressable>
      </View>

      <View style={{ gap: spacing.sm }}>
        {ROWS.map((row) => (
          <View key={row.join('')} style={[styles.row, { gap: spacing.sm }]}>
            {row.map((key) => (
              <Pressable
                key={key}
                onPress={() => onChange(applyKey(value, key))}
                accessibilityRole="button"
                accessibilityLabel={
                  key === '.' ? 'Decimal point' : key === '00' ? 'Double zero' : key
                }
                style={({ pressed }) => [
                  styles.key,
                  {
                    borderRadius: radius.card,
                    backgroundColor: pressed ? colors.border : colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text variant="title" tabular>
                  {key}
                </Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  displayRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backspace: {
    width: MIN_TOUCH + 8,
    height: MIN_TOUCH + 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
  },
  key: {
    flex: 1,
    minHeight: 56,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
