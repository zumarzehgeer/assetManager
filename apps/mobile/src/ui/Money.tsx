import { formatINR, spokenINR, type Paise } from '@asset-manager/core';

import type { ColorTokens, TypeVariant } from '@/theme';

import { Text, type TextProps } from './Text';

/**
 * - `income`: money in. Shown "+₹450" in the positive colour.
 * - `expense`: money out. Shown "−₹450" in the negative colour.
 * - `net`: a result that can go either way (net cash flow). Sign and colour follow the value.
 * - `plain`: no sign, normal text colour (balances, asset values, budgets).
 */
export type MoneyKind = 'income' | 'expense' | 'net' | 'plain';

export interface MoneyProps extends Omit<TextProps, 'children' | 'color'> {
  /** Whole paise. For `income` and `expense`, pass the stored positive amount. */
  paise: Paise;
  kind?: MoneyKind;
  variant?: TypeVariant;
  alwaysShowPaise?: boolean;
}

/** The value as it should be read: expenses count as negative. */
function signedValue(paise: Paise, kind: MoneyKind): Paise {
  return kind === 'expense' ? -Math.abs(paise) : kind === 'income' ? Math.abs(paise) : paise;
}

function colorFor(value: Paise, kind: MoneyKind): keyof ColorTokens {
  if (kind === 'plain' || value === 0) return 'text';
  return value > 0 ? 'positive' : 'negative';
}

/** Formats paise in Indian style with sign and colour. Screen readers hear "minus 450 rupees". */
export function Money({
  paise,
  kind = 'plain',
  variant = 'body',
  alwaysShowPaise = false,
  ...rest
}: MoneyProps) {
  const value = signedValue(paise, kind);
  const text = formatINR(value, {
    sign: kind === 'plain' ? 'never' : 'always',
    alwaysShowPaise,
  });

  return (
    <Text
      {...rest}
      variant={variant}
      color={colorFor(value, kind)}
      tabular
      accessibilityLabel={spokenINR(kind === 'plain' ? Math.abs(value) : value)}
    >
      {text}
    </Text>
  );
}
