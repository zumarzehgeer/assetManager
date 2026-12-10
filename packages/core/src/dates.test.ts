import { describe, expect, it } from 'vitest';

import {
  addDays,
  addMonths,
  daysBetween,
  formatDay,
  formatMonth,
  isDateString,
  lastDayOfMonth,
  monthOf,
  monthRange,
  localDate,
  weekday,
} from './dates';

describe('isDateString', () => {
  it.each(['2026-01-31', '2028-02-29', '2026-12-01'])('accepts %s', (d) => {
    expect(isDateString(d)).toBe(true);
  });

  it.each(['2026-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '26-01-01', '2026-1-1', ''])(
    'rejects %j',
    (d) => expect(isDateString(d)).toBe(false),
  );
});

describe('month boundaries', () => {
  it('knows the month of a date on the 31st', () => {
    expect(monthOf('2026-12-31')).toBe('2026-12');
  });

  it('finds the last day, including February in a leap year', () => {
    expect(lastDayOfMonth('2026-02')).toBe('2026-02-28');
    expect(lastDayOfMonth('2028-02')).toBe('2028-02-29');
    expect(lastDayOfMonth('2026-12')).toBe('2026-12-31');
  });

  it('moves between months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-03', -15)).toBe('2024-12');
  });

  it('lists a run of months, oldest first', () => {
    expect(monthRange('2026-11', '2027-01')).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(monthRange('2026-05', '2026-04')).toEqual([]);
  });
});

describe('day arithmetic', () => {
  it('adds days across February', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('counts days between dates', () => {
    expect(daysBetween('2026-12-01', '2027-01-01')).toBe(31);
    expect(daysBetween('2026-12-02', '2026-12-01')).toBe(-1);
  });
});

describe('labels', () => {
  it('names a month', () => {
    expect(formatMonth('2026-12')).toBe('December 2026');
  });

  it('says Today and Yesterday, otherwise the date', () => {
    expect(formatDay('2026-12-07', '2026-12-07')).toBe('Today');
    expect(formatDay('2026-12-06', '2026-12-07')).toBe('Yesterday');
    expect(formatDay('2026-12-05', '2026-12-07')).toBe('5 Dec 2026');
  });
});

describe('localDate', () => {
  it("is the calendar date on the phone's own clock", () => {
    expect(localDate(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});

describe('weekday', () => {
  it('counts from Monday', () => {
    expect(weekday('2026-12-07')).toBe(0); // a Monday
    expect(weekday('2026-12-13')).toBe(6); // a Sunday
    expect(weekday('2026-12-01')).toBe(1);
  });
});
