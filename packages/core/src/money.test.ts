import { describe, expect, it } from 'vitest';

import {
  MAX_ENTRY_PAISE,
  MINUS,
  formatINR,
  formatPercent,
  parseAmount,
  groupIndian,
  isValidEntryAmount,
  parseRupeesToPaise,
  spokenINR,
  rupeesDecimal,
} from './money';

describe('groupIndian', () => {
  it.each([
    ['0', '0'],
    ['999', '999'],
    ['1000', '1,000'],
    ['99999', '99,999'],
    ['100000', '1,00,000'],
    ['1234567', '12,34,567'],
    ['100000000', '10,00,00,000'],
  ])('%s → %s', (input, expected) => {
    expect(groupIndian(input)).toBe(expected);
  });
});

describe('formatINR', () => {
  it('hides paise when they are zero', () => {
    expect(formatINR(45000)).toBe('₹450');
  });

  it('shows two-digit paise', () => {
    expect(formatINR(45050)).toBe('₹450.50');
    expect(formatINR(45005)).toBe('₹450.05');
    expect(formatINR(5)).toBe('₹0.05');
  });

  it('can always show paise', () => {
    expect(formatINR(45000, { alwaysShowPaise: true })).toBe('₹450.00');
  });

  it('uses Indian grouping', () => {
    expect(formatINR(10_000_000)).toBe('₹1,00,000');
    expect(formatINR(1_000_000_000)).toBe('₹1,00,00,000');
  });

  it('handles ₹10 crore and the entry maximum', () => {
    expect(formatINR(10_000_000_000)).toBe('₹10,00,00,000');
    expect(formatINR(MAX_ENTRY_PAISE)).toBe('₹99,99,99,999.99');
  });

  it('formats zero', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(0, { sign: 'always' })).toBe('₹0');
  });

  it('puts a typographic minus before negatives by default', () => {
    expect(formatINR(-1_200_00)).toBe(`${MINUS}₹1,200`);
  });

  it('adds a plus to positives when asked', () => {
    expect(formatINR(800_000, { sign: 'always' })).toBe('+₹8,000');
  });

  it('can drop the sign entirely', () => {
    expect(formatINR(-45050, { sign: 'never' })).toBe('₹450.50');
  });

  it('refuses fractional paise', () => {
    expect(() => formatINR(10.5)).toThrow(RangeError);
    expect(() => formatINR(Number.NaN)).toThrow(RangeError);
  });
});

describe('spokenINR', () => {
  it.each([
    [45000, '450 rupees'],
    [45050, '450 rupees 50 paise'],
    [100, '1 rupee'],
    [1, '1 paisa'],
    [50, '50 paise'],
    [0, '0 rupees'],
    [-45050, 'minus 450 rupees 50 paise'],
    [10_000_000, '100000 rupees'],
  ])('%i → "%s"', (paise, expected) => {
    expect(spokenINR(paise)).toBe(expected);
  });
});

describe('parseRupeesToPaise', () => {
  it.each([
    ['450', 45000],
    ['450.5', 45050],
    ['450.50', 45050],
    ['450.05', 45005],
    ['450.', 45000],
    ['.75', 75],
    ['0', 0],
    ['1,000', 100000],
    [' 12 ', 1200],
    ['999999999.99', 99_999_999_999],
  ])('"%s" → %i', (input, expected) => {
    expect(parseRupeesToPaise(input)).toBe(expected);
  });

  it.each(['', '.', 'abc', '1.2.3', '4.567', '-5', '1e3'])('rejects "%s"', (input) => {
    expect(parseRupeesToPaise(input)).toBeNull();
  });

  it('avoids float rounding errors', () => {
    // 0.1 + 0.2 style bugs would give 1.1499999 → 114 instead of 115
    expect(parseRupeesToPaise('1.15')).toBe(115);
    expect(parseRupeesToPaise('4.35')).toBe(435);
  });
});

describe('isValidEntryAmount', () => {
  it('accepts whole paise from 1 to the maximum', () => {
    expect(isValidEntryAmount(1)).toBe(true);
    expect(isValidEntryAmount(MAX_ENTRY_PAISE)).toBe(true);
  });

  it('rejects zero, negatives, fractions and amounts over the maximum', () => {
    expect(isValidEntryAmount(0)).toBe(false);
    expect(isValidEntryAmount(-100)).toBe(false);
    expect(isValidEntryAmount(10.5)).toBe(false);
    expect(isValidEntryAmount(MAX_ENTRY_PAISE + 1)).toBe(false);
  });
});

describe('parseRupeesToPaise limits', () => {
  it('rejects a number too large to hold exactly', () => {
    expect(parseRupeesToPaise('999999999999999999')).toBeNull();
  });
});

describe('formatPercent', () => {
  it('uses the same minus sign as amounts', () => {
    expect(formatPercent(42)).toBe('42%');
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(-10)).toBe('−10%');
  });
});

describe('parseAmount', () => {
  it('tells nothing typed apart from nonsense', () => {
    expect(parseAmount('  ')).toBeNull();
    expect(parseAmount('12,000')).toBe(1_200_000);
    expect(parseAmount('twelve')).toBeUndefined();
    expect(parseAmount('9999999999')).toBeUndefined();
  });
});

describe('rupeesDecimal', () => {
  it('writes two decimals, with no grouping', () => {
    expect([0, 5, 123_450, -100].map(rupeesDecimal)).toEqual(['0.00', '0.05', '1234.50', '-1.00']);
  });
});
