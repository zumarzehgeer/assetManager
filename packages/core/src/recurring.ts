/** When a monthly repeating entry falls due (plan section 7, point 7). */
import { addDays, addMonths, lastDayOfMonth, monthOf, type DateString, type Month } from './dates';

/** 1 to 28, or the month's last day. */
export type DayOfMonth = number | 'last';

/** A new phone never brings back anything older than this (F40). */
const MONTHS_BACK = 2;

export function dueDateIn(month: Month, dayOfMonth: DayOfMonth): DateString {
  if (dayOfMonth === 'last') return lastDayOfMonth(month);
  return `${month}-${String(dayOfMonth).padStart(2, '0')}`;
}

/** The same day of the month two months ago, or that month's end if it is shorter. */
function earliestDate(today: DateString): DateString {
  const month = addMonths(monthOf(today), -MONTHS_BACK);
  const sameDay = `${month}-${today.slice(8)}`;
  const end = lastDayOfMonth(month);
  return sameDay < end ? sameDay : end;
}

export interface Schedule {
  dayOfMonth: DayOfMonth;
  startDate: DateString;
}

/**
 * The due dates to create entries for, oldest first: from the start date up to today, only
 * after `generatedThrough` and never more than two months back.
 */
export function dueDates(
  { dayOfMonth, startDate }: Schedule,
  today: DateString,
  generatedThrough: DateString | null,
): DateString[] {
  const dates: DateString[] = [];
  const earliest = earliestDate(today);
  for (let month = monthOf(earliest); month <= monthOf(today); month = addMonths(month, 1)) {
    const date = dueDateIn(month, dayOfMonth);
    if (date < earliest || date < startDate || date > today) continue;
    if (generatedThrough !== null && date <= generatedThrough) continue;
    dates.push(date);
  }
  return dates;
}

/**
 * The schedule for "Repeat monthly" on an entry. It only looks forward: months since an old
 * entry may have been logged by hand. A day of 29 to 31 becomes the last day, from the month
 * after the entry's, so that month is never asked for twice.
 */
export function scheduleFrom(entryDate: DateString, today: DateString): Schedule {
  const day = Number(entryDate.slice(8));
  const after = day > 28 ? `${addMonths(monthOf(entryDate), 1)}-01` : addDays(entryDate, 1);
  return { dayOfMonth: day > 28 ? 'last' : day, startDate: after > today ? after : today };
}

interface Switchable {
  id: string;
  isActive: boolean;
}

/** Whether what a rule points at is gone or switched off, so nothing more comes of it. */
export function targetStopped(
  { assetId, liabilityId }: { assetId: string | null; liabilityId: string | null },
  assets: readonly Switchable[],
  liabilities: readonly Switchable[],
): boolean {
  const off = (rows: readonly Switchable[], id: string | null) =>
    id !== null && !rows.some((row) => row.id === id && row.isActive);
  return off(assets, assetId) || off(liabilities, liabilityId);
}

/** The first due date after today. */
export function nextDueDate({ dayOfMonth, startDate }: Schedule, today: DateString): DateString {
  const tomorrow = addDays(today, 1);
  const from = startDate > tomorrow ? startDate : tomorrow;
  const date = dueDateIn(monthOf(from), dayOfMonth);
  return date >= from ? date : dueDateIn(addMonths(monthOf(from), 1), dayOfMonth);
}
