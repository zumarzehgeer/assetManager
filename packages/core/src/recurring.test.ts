import { describe, expect, it } from 'vitest';

import { dueDateIn, dueDates, nextDueDate, scheduleFrom, targetStopped } from './recurring';

const rule = (dayOfMonth: number | 'last', startDate = '2026-01-01') => ({ dayOfMonth, startDate });

describe('dueDateIn', () => {
  it('pads the day, and finds the end of a month', () => {
    expect(dueDateIn('2026-02', 5)).toBe('2026-02-05');
    expect(dueDateIn('2026-02', 'last')).toBe('2026-02-28');
    expect(dueDateIn('2028-02', 'last')).toBe('2028-02-29');
  });
});

describe('dueDates', () => {
  it('gives today, but nothing after it', () => {
    expect(dueDates(rule(14, '2026-12-01'), '2026-12-14', null)).toEqual(['2026-12-14']);
    expect(dueDates(rule(15, '2026-12-01'), '2026-12-14', null)).toEqual([]);
  });

  it('never goes more than two months back', () => {
    expect(dueDates(rule(10), '2026-12-14', null)).toEqual(['2026-11-10', '2026-12-10']);
    expect(dueDates(rule(14), '2026-12-14', null)).toEqual([
      '2026-10-14',
      '2026-11-14',
      '2026-12-14',
    ]);
  });

  it('uses the end of a shorter month for the two month limit', () => {
    expect(dueDates(rule('last'), '2026-04-30', null)).toEqual([
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('starts no earlier than the start date', () => {
    expect(dueDates(rule(10, '2026-11-11'), '2026-12-14', null)).toEqual(['2026-12-10']);
  });

  it('gives only dates after the last generated one', () => {
    expect(dueDates(rule(10), '2026-12-14', '2026-11-10')).toEqual(['2026-12-10']);
    expect(dueDates(rule(10), '2026-12-14', '2026-12-14')).toEqual([]);
  });

  it('crosses a year', () => {
    expect(dueDates(rule(20), '2027-01-21', null)).toEqual(['2026-12-20', '2027-01-20']);
  });
});

describe('nextDueDate', () => {
  it('is this month if the day is still to come, else next month', () => {
    expect(nextDueDate(rule(20), '2026-12-14')).toBe('2026-12-20');
    expect(nextDueDate(rule(14), '2026-12-14')).toBe('2027-01-14');
    expect(nextDueDate(rule('last'), '2026-12-31')).toBe('2027-01-31');
  });

  it('waits for the start date', () => {
    expect(nextDueDate(rule(5, '2027-02-01'), '2026-12-14')).toBe('2027-02-05');
    expect(nextDueDate(rule(5, '2027-02-06'), '2026-12-14')).toBe('2027-03-05');
  });
});

describe('scheduleFrom', () => {
  it('starts after the entry', () => {
    expect(scheduleFrom('2026-12-05', '2026-12-05')).toEqual({
      dayOfMonth: 5,
      startDate: '2026-12-06',
    });
    expect(scheduleFrom('2026-11-30', '2026-11-30')).toEqual({
      dayOfMonth: 'last',
      startDate: '2026-12-01',
    });
  });

  // Months since an old entry may well have been logged by hand.
  it('never asks about the past', () => {
    expect(scheduleFrom('2026-10-01', '2026-12-14').startDate).toBe('2026-12-14');
    expect(scheduleFrom('2026-10-31', '2026-12-14').startDate).toBe('2026-12-14');
  });
});

describe('targetStopped', () => {
  const assets = [
    { id: 'room', isActive: true },
    { id: 'sold', isActive: false },
  ];
  const loans = [{ id: 'bike', isActive: false }];
  const stopped = (assetId: string | null, liabilityId: string | null = null) =>
    targetStopped({ assetId, liabilityId }, assets, loans);

  it('is true for an inactive or missing asset or loan', () => {
    expect(stopped(null)).toBe(false);
    expect(stopped('room')).toBe(false);
    expect(stopped('sold')).toBe(true);
    expect(stopped('deleted')).toBe(true);
    expect(stopped(null, 'bike')).toBe(true);
    expect(stopped(null, 'deleted')).toBe(true);
  });
});
