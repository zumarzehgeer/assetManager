import { describePayback, monthlyRows, yieldText } from './model';

describe('yieldText', () => {
  it('shows one decimal place and the real minus sign', () => {
    expect(yieldText({ percent: 8.44, months: 12 })).toBe('8.4% a year');
    expect(yieldText({ percent: -2.5, months: 3 })).toBe('−2.5% a year');
    expect(yieldText({ percent: -0.01, months: 3 })).toBe('0% a year');
    expect(yieldText(null)).toBe('Not enough data');
  });
});

describe('describePayback', () => {
  it('says how far along it is and how long is left', () => {
    expect(describePayback({ status: 'paying-back', progress: 0.427, monthsLeft: 30 })).toEqual({
      headline: '42% paid back',
      detail: 'About 3 years to go at the current rate',
    });
  });

  it('never shows progress below zero', () => {
    expect(describePayback({ status: 'not-paying-back', progress: -0.2 }).headline).toBe(
      '0% paid back',
    );
  });

  it('names the month it was paid back', () => {
    expect(describePayback({ status: 'paid-back', progress: 1.2, month: '2026-05' }).headline).toBe(
      'Paid back in May 2026',
    );
  });
});

describe('monthlyRows', () => {
  const entry = (date: string, kind: 'income' | 'asset_cost', amountPaise: number) => ({
    id: date + kind,
    kind,
    amountPaise,
    date,
    status: 'confirmed' as const,
    categoryId: null,
    assetId: 'flat',
    liabilityId: null,
    createdAt: `${date}T10:00:00.000Z`,
    deletedAt: null,
  });

  it('starts at the first month with anything in it, newest first', () => {
    const rows = monthlyRows(
      [entry('2026-10-03', 'income', 500), entry('2026-12-01', 'asset_cost', 200)],
      'flat',
      '2026-12-10',
    );
    expect(rows.map((r) => [r.key, r.values])).toEqual([
      ['2026-12', [0, 200]],
      ['2026-11', [0, 0]],
      ['2026-10', [500, 0]],
    ]);
  });

  it('is empty for an asset with no entries', () => {
    expect(monthlyRows([], 'flat', '2026-12-10')).toEqual([]);
  });
});
