import { formatINR, spokenINR, type Paise } from '@asset-manager/core';

import { typography, type ColorTokens, type TypeVariant } from '@/theme';

import { Text, type TextProps } from '../primitives/Text';

/**
 * - `income`: money in. "+₹450" in blue pen.
 * - `expense`: money out. "−₹450" in red pen.
 * - `net`: can go either way (net cash flow). Sign and colour follow the value.
 * - `plain`: no sign, ink colour (balances, asset values, budgets).
 */
export type MoneyKind = 'income' | 'expense' | 'net' | 'plain';

export interface MoneyProps extends Omit<TextProps, 'children' | 'color'> {
  /** Whole paise. For `income` and `expense`, pass the stored positive amount. */
  paise: Paise;
  kind?: MoneyKind;
  variant?: TypeVariant;
  alwaysShowPaise?: boolean;
  /** A projection or approximation: pencil colour, "≈" prefix, read as "about". */
  estimate?: boolean;
}

/** Variants big enough that paise are set smaller and muted. */
const LARGE: ReadonlySet<TypeVariant> = new Set(['hero', 'display', 'title']);
const PAISE_SCALE = 0.6;

/** The value as it should be read: expenses count as negative. */
function signedValue(paise: Paise, kind: MoneyKind): Paise {
  return kind === 'expense' ? -Math.abs(paise) : kind === 'income' ? Math.abs(paise) : paise;
}

function colorFor(value: Paise, kind: MoneyKind, estimate: boolean): keyof ColorTokens {
  if (estimate) return 'pencil';
  if (kind === 'plain' || value === 0) return 'text';
  return value > 0 ? 'positive' : 'negative';
}

/** Formats paise in Indian style with sign and colour. Screen readers hear "minus 450 rupees". */
export function Money({
  paise,
  kind = 'plain',
  variant = 'body',
  alwaysShowPaise = false,
  estimate = false,
  ...rest
}: MoneyProps) {
  const value = signedValue(paise, kind);
  const text = `${estimate ? '≈' : ''}${formatINR(value, {
    sign: kind === 'plain' ? 'never' : 'always',
    alwaysShowPaise,
  })}`;
  const spoken = spokenINR(kind === 'plain' ? Math.abs(value) : value);
  const label = estimate ? `about ${spoken}` : spoken;

  const dot = text.lastIndexOf('.');
  const splitPaise = LARGE.has(variant) && dot !== -1;

  return (
    <Text
      {...rest}
      variant={variant}
      color={colorFor(value, kind, estimate)}
      tabular
      accessibilityLabel={label}
    >
      {splitPaise ? (
        <>
          {text.slice(0, dot)}
          <PaiseText variant={variant}>{text.slice(dot)}</PaiseText>
        </>
      ) : (
        text
      )}
    </Text>
  );
}

function PaiseText({ variant, children }: { variant: TypeVariant; children: string }) {
  const fontSize = Math.round(typography[variant].fontSize * PAISE_SCALE);
  return (
    <Text variant={variant} color="textMuted" tabular style={{ fontSize, letterSpacing: 0 }}>
      {children}
    </Text>
  );
}
