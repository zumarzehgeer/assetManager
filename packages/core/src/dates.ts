/**
 * Calendar arithmetic on plain strings (plan 5.1). A date is the local calendar day
 * "YYYY-MM-DD" and a month is "YYYY-MM". Arithmetic runs in UTC, so time zones and
 * daylight saving can never shift a day. "Today" is always passed in by the caller.
 */
export type DateString = string;
export type Month = string;

const DAY_MS = 86_400_000;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const toUtc = (date: DateString) => Date.parse(`${date}T00:00:00Z`);
const fromUtc = (ms: number): DateString => new Date(ms).toISOString().slice(0, 10);

/** True for a real calendar day written as YYYY-MM-DD (so not 31 April). */
export function isDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = toUtc(value);
  return !Number.isNaN(ms) && fromUtc(ms) === value;
}

export const monthOf = (date: DateString): Month => date.slice(0, 7);

/** Months since year 0, which makes month arithmetic plain addition. */
const monthIndex = (month: Month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;

const monthFromIndex = (index: number): Month =>
  `${String(Math.floor(index / 12)).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`;

export const addMonths = (month: Month, count: number): Month =>
  monthFromIndex(monthIndex(month) + count);

/** Every month from `first` to `last` inclusive, oldest first. Empty if `last` is earlier. */
export function monthRange(first: Month, last: Month): Month[] {
  const length = Math.max(0, monthIndex(last) - monthIndex(first) + 1);
  return Array.from({ length }, (_, i) => addMonths(first, i));
}

export const addDays = (date: DateString, count: number): DateString =>
  fromUtc(toUtc(date) + count * DAY_MS);

export const daysBetween = (from: DateString, to: DateString): number =>
  Math.round((toUtc(to) - toUtc(from)) / DAY_MS);

export const lastDayOfMonth = (month: Month): DateString =>
  addDays(`${addMonths(month, 1)}-01`, -1);

/** 0 for Monday to 6 for Sunday, for laying out a calendar. */
export function weekday(date: DateString): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

const monthName = (month: Month): string => String(MONTH_NAMES[Number(month.slice(5, 7)) - 1]);

/** "December 2026". */
export const formatMonth = (month: Month): string => `${monthName(month)} ${month.slice(0, 4)}`;

/** The calendar date on this device's clock. Pass the result in wherever "today" is needed. */
export function localDate(now: Date): DateString {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** "Today", "Yesterday" or "5 Dec 2026". */
export function formatDay(date: DateString, today: DateString): string {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  const month = monthName(monthOf(date)).slice(0, 3);
  return `${Number(date.slice(8, 10))} ${month} ${date.slice(0, 4)}`;
}
