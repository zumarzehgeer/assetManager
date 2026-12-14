import { formatINR, spokenINR, type Paise } from '@asset-manager/core';
import { View } from 'react-native';

import { useTheme, type ColorTokens } from '@/theme';

import { Text } from '../primitives/Text';

export interface BarSeries {
  /** "This month", "Income". Shown in the key and read with each amount. */
  name: string;
  tone: keyof ColorTokens;
  /** Which way the money went, for the sign on each amount. */
  flow: 'in' | 'out';
}

export interface BarRow {
  key: string;
  label: string;
  /** One amount per series, never negative. */
  values: Paise[];
}

export interface BarCompareProps {
  series: BarSeries[];
  rows: BarRow[];
}

/**
 * Horizontal bars compared in pairs (docs/DESIGN.md, section 7): every bar has its amount at
 * its end, so nothing is only in the picture.
 */
export function BarCompare({ series, rows }: BarCompareProps) {
  const { colors, spacing, radius } = useTheme();
  const largest = Math.max(1, ...rows.flatMap((row) => row.values));

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ flexDirection: 'row', gap: spacing.lg }}>
        {series.map((s) => (
          <View
            key={s.name}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
          >
            <View
              style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: colors[s.tone] }}
            />
            <Text variant="caption" color="textMuted">
              {s.name}
            </Text>
          </View>
        ))}
      </View>
      {rows.map((row) => (
        <View
          key={row.key}
          accessible
          accessibilityLabel={`${row.label}: ${series
            .map((s, i) => `${s.name.toLowerCase()} ${spokenINR(row.values[i] ?? 0)}`)
            .join(', ')}`}
          style={{ gap: spacing.xs }}
        >
          <Text variant="label">{row.label}</Text>
          {series.map((s, i) => {
            const value = row.values[i] ?? 0;
            return (
              <View
                key={s.name}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
              >
                {/* The bar shares what the amount leaves, so a long one never pushes it off. */}
                <View style={{ flex: 1 }}>
                  <View
                    style={{
                      width: `${(value / largest) * 100}%`,
                      height: 8,
                      borderRadius: radius.full,
                      backgroundColor: colors[s.tone],
                    }}
                  />
                </View>
                <Text
                  variant="label"
                  color="textMuted"
                  tabular
                  style={{ minWidth: 96 }}
                  align="right"
                >
                  {formatINR(s.flow === 'in' ? value : -value, { sign: 'always' })}
                </Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
