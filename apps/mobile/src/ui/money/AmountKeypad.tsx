import { groupIndian, parseRupeesToPaise, spokenINR } from '@asset-manager/core';
import * as Haptics from 'expo-haptics';
import { Delete } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { ICON_STROKE, MIN_TOUCH, typography, useTheme } from '@/theme';

import { applyKey, backspace, type KeypadKey } from './keypad';
import { Text } from '../primitives/Text';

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

/** Paise in the display are set smaller, matching <Money> at display size. */
const PAISE_FONT_SIZE = Math.round(typography.display.fontSize * 0.6);

/** What a screen reader says for the typed text, e.g. "450 rupees 50 paise". */
export function spokenAmount(value: string): string {
  const paise = parseRupeesToPaise(value);
  return value === '' || paise === null ? 'empty' : spokenINR(paise);
}

/**
 * Number pad for entering amounts, with no system keyboard (plan 9.3).
 * Tap backspace to delete one character; long-press it to clear.
 */
export function AmountKeypad({ value, onChange }: AmountKeypadProps) {
  const { colors, spacing, radius } = useTheme();
  const shown = displayAmount(value);
  const [rupees, paise] = shown.split('.');

  /** Change the amount; tick only when a key actually changed it, so a refused key feels different. */
  const press = (next: string) => {
    if (next === value) return;
    void Haptics.selectionAsync();
    onChange(next);
  };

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
          accessibilityLabel={`Amount: ${spokenAmount(value)}`}
          testID="amount-display"
        >
          ₹{rupees}
          {paise !== undefined ? (
            <Text variant="display" color="textMuted" tabular style={{ fontSize: PAISE_FONT_SIZE }}>
              .{paise}
            </Text>
          ) : null}
        </Text>
        <Pressable
          onPress={() => press(backspace(value))}
          onLongPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onChange('');
          }}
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
          <Delete size={28} strokeWidth={ICON_STROKE} color={colors.text} />
        </Pressable>
      </View>

      <View style={{ gap: spacing.sm }}>
        {ROWS.map((row) => (
          <View key={row.join('')} style={[styles.row, { gap: spacing.sm }]}>
            {row.map((key) => (
              <Pressable
                key={key}
                onPress={() => press(applyKey(value, key))}
                accessibilityRole="button"
                accessibilityLabel={
                  key === '.' ? 'Decimal point' : key === '00' ? 'Double zero' : key
                }
                style={({ pressed }) => [
                  styles.key,
                  {
                    borderRadius: radius.control,
                    backgroundColor: pressed ? colors.accentSoft : colors.bg,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
});
