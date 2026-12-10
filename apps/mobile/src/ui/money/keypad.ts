/**
 * Input rules for the amount keypad, kept apart from the UI so they're easy to test.
 * The value is the rupee text as typed, e.g. "" → "4" → "45" → "45." → "45.5".
 */
import type { Paise } from '@asset-manager/core';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | '.';

/** Up to ₹99,99,99,999.99, matching MAX_ENTRY_PAISE in core. */
export const MAX_RUPEE_DIGITS = 9;
export const MAX_DECIMALS = 2;

function addDigit(value: string, digit: string): string {
  const [whole = '', fraction] = value.split('.');

  if (fraction !== undefined) {
    return fraction.length >= MAX_DECIMALS ? value : value + digit;
  }
  // No leading zeros: "0" followed by "5" becomes "5".
  if (whole === '0') return digit === '0' ? value : digit;
  if (whole.length >= MAX_RUPEE_DIGITS) return value;
  return value + digit;
}

/** Returns the new text after a key press. Keys that would make the amount invalid do nothing. */
export function applyKey(value: string, key: KeypadKey): string {
  if (key === '.') {
    if (value.includes('.')) return value;
    return value === '' ? '0.' : `${value}.`;
  }
  if (key === '00') {
    if (value === '' || value === '0') return value;
    return addDigit(addDigit(value, '0'), '0');
  }
  return addDigit(value, key);
}

export function backspace(value: string): string {
  return value.slice(0, -1);
}

/** Paise as the keypad would have it typed: 45050 → "450.50", 45000 → "450". */
export function keypadText(paise: Paise): string {
  const rest = paise % 100;
  const rupees = String((paise - rest) / 100);
  return rest === 0 ? rupees : `${rupees}.${String(rest).padStart(2, '0')}`;
}
