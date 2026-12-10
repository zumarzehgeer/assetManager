import { applyKey, backspace, keypadText, type KeypadKey } from './keypad';

/** Presses keys in order, starting from an empty amount. */
function type(...keys: KeypadKey[]): string {
  return keys.reduce<string>((value, key) => applyKey(value, key), '');
}

describe('applyKey', () => {
  it('builds whole rupees', () => {
    expect(type('4', '5', '0')).toBe('450');
  });

  it('accepts up to two decimals and ignores a third', () => {
    expect(type('4', '5', '.', '5')).toBe('45.5');
    expect(type('4', '5', '.', '5', '0')).toBe('45.50');
    expect(type('4', '5', '.', '5', '0', '9')).toBe('45.50');
  });

  it('starts a lone decimal point with zero', () => {
    expect(type('.')).toBe('0.');
    expect(type('.', '7', '5')).toBe('0.75');
  });

  it('allows only one decimal point', () => {
    expect(type('4', '.', '.', '5')).toBe('4.5');
  });

  it('never keeps a leading zero', () => {
    expect(type('0', '5')).toBe('5');
    expect(type('0', '0', '0')).toBe('0');
  });

  it('ignores "00" on an empty or zero amount', () => {
    expect(type('00')).toBe('');
    expect(type('0', '00')).toBe('0');
  });

  it('adds two zeros with "00"', () => {
    expect(type('5', '00')).toBe('500');
    expect(type('5', '.', '00')).toBe('5.00');
    // Only one decimal place is left, so "00" adds one zero and stops.
    expect(type('5', '.', '1', '00')).toBe('5.10');
  });

  it('caps rupees at nine digits (₹99,99,99,999)', () => {
    const nine: KeypadKey[] = ['9', '9', '9', '9', '9', '9', '9', '9', '9'];
    expect(type(...nine)).toBe('999999999');
    expect(type(...nine, '9')).toBe('999999999');
    expect(type(...nine, '00')).toBe('999999999');
    expect(type(...nine, '.', '9', '9')).toBe('999999999.99');
  });
});

describe('backspace', () => {
  it('removes the last character', () => {
    expect(backspace('45.5')).toBe('45.');
    expect(backspace('45.')).toBe('45');
    expect(backspace('4')).toBe('');
    expect(backspace('')).toBe('');
  });
});

describe('keypadText', () => {
  it('writes an amount the way it would be typed', () => {
    expect(keypadText(45_000)).toBe('450');
    expect(keypadText(45_050)).toBe('450.50');
    expect(keypadText(5)).toBe('0.05');
    expect(keypadText(0)).toBe('0');
  });
});
