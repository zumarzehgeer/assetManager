/**
 * Money helpers. Every amount is an integer number of paise; floats never touch money.
 *
 * Indian grouping (₹1,00,000) is done by hand so the output is identical on every
 * phone and in tests, without relying on the device's locale data.
 */

/** A whole number of paise. Signed only for derived values such as net cash flow. */
export type Paise = number;

export const PAISE_PER_RUPEE = 100;

/** The largest amount one entry can hold: ₹99,99,99,999.99 (just under ₹100 crore). */
export const MAX_ENTRY_PAISE: Paise = 99_999_999_999;

/** Typographic minus sign, which lines up with the plus sign in tabular figures. */
export const MINUS = '−';

/** True for a valid entry amount: a whole number of paise, above zero, within the limit. */
export function isValidEntryAmount(paise: Paise): boolean {
  return Number.isSafeInteger(paise) && paise > 0 && paise <= MAX_ENTRY_PAISE;
}

/** Groups the digits of a non-negative whole number the Indian way: 1234567 → "12,34,567". */
export function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const pairs = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${pairs},${lastThree}`;
}

export type SignDisplay =
  /** "−" for negatives only (default). */
  | 'auto'
  /** "+" for positives and "−" for negatives; zero has no sign. */
  | 'always'
  /** No sign at all; the caller shows direction another way. */
  | 'never';

export interface FormatOptions {
  sign?: SignDisplay;
  /** Show ".00" even for whole rupees. Default false: paise are hidden when zero. */
  alwaysShowPaise?: boolean;
}

function assertWholePaise(paise: Paise): void {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError(`Amounts must be whole paise, got ${paise}`);
  }
}

/** A whole percent with the same minus sign as amounts: −10 → "−10%". */
export const formatPercent = (percent: number): string =>
  `${percent < 0 ? MINUS : ''}${Math.abs(percent)}%`;

/** Formats paise as rupees: 45050 → "₹450.50", 10000000 → "₹1,00,000", −120000 → "−₹1,200". */
export function formatINR(paise: Paise, options: FormatOptions = {}): string {
  assertWholePaise(paise);
  const { sign = 'auto', alwaysShowPaise = false } = options;

  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / PAISE_PER_RUPEE);
  const rest = abs % PAISE_PER_RUPEE;

  let text = `₹${groupIndian(String(rupees))}`;
  if (rest !== 0 || alwaysShowPaise) {
    text += `.${String(rest).padStart(2, '0')}`;
  }

  if (paise < 0 && sign !== 'never') return `${MINUS}${text}`;
  if (paise > 0 && sign === 'always') return `+${text}`;
  return text;
}

/**
 * Words a screen reader can say: −45050 → "minus 450 rupees 50 paise".
 * Digits are left ungrouped so TalkBack reads them as one number.
 */
export function spokenINR(paise: Paise): string {
  assertWholePaise(paise);
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / PAISE_PER_RUPEE);
  const rest = abs % PAISE_PER_RUPEE;

  const parts: string[] = [];
  if (rupees > 0 || rest === 0) parts.push(`${rupees} ${rupees === 1 ? 'rupee' : 'rupees'}`);
  if (rest > 0) parts.push(`${rest} ${rest === 1 ? 'paisa' : 'paise'}`);

  const words = parts.join(' ');
  return paise < 0 ? `minus ${words}` : words;
}

const RUPEE_INPUT = /^(\d*)(?:\.(\d{0,2}))?$/;

/**
 * Parses what the user typed, in rupees, into paise using string arithmetic only.
 * "450" → 45000, "450.5" → 45050, ".75" → 75, "1,000" → 100000.
 * Returns null when the text isn't a valid amount (letters, two dots, three decimals, empty).
 */
export function parseRupeesToPaise(input: string): Paise | null {
  const cleaned = input.trim().replace(/,/g, '');
  const match = RUPEE_INPUT.exec(cleaned);
  if (!match) return null;

  const whole = String(match[1]); // the first group always matches, if only ""
  const fraction = match[2] ?? '';
  if (whole === '' && fraction === '') return null;

  const paise = Number(whole || '0') * PAISE_PER_RUPEE + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

/** An amount typed into a text box: `null` if empty, `undefined` if it isn't an amount. */
export function parseAmount(text: string): Paise | null | undefined {
  if (text.trim() === '') return null;
  const paise = parseRupeesToPaise(text);
  return paise === null || paise > MAX_ENTRY_PAISE ? undefined : paise;
}

/** Rupees as a plain number for a spreadsheet: "1234.50", with no symbol or grouping. */
export function rupeesDecimal(paise: Paise): string {
  assertWholePaise(paise);
  return (paise / PAISE_PER_RUPEE).toFixed(2);
}
