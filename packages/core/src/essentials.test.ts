import { describe, expect, it } from 'vitest';

import { allocateCoverage } from './coverage';
import { essentialCost, firstHistoryDate, freedomRatio, historyStartMonth } from './essentials';
import { ASSET_PURCHASES_CATEGORY_ID, type Category, type Entry } from './model';
import { assetCost, assetIncome, category, expense, rs } from './testing/fixtures';

const rent = category({ id: 'rent', name: 'Rent', monthlyBudgetPaise: rs(12_000) });
const food = category({ id: 'groceries', name: 'Groceries' });

describe('historyStartMonth (F43)', () => {
  it('counts the first month when something was logged by the 5th', () => {
    expect(historyStartMonth('2026-09-05')).toBe('2026-09');
  });

  it('leaves out a half-empty first month', () => {
    expect(historyStartMonth('2026-09-06')).toBe('2026-10');
  });

  it('is null with no entries at all', () => {
    expect(historyStartMonth(null)).toBeNull();
  });
});

describe('firstHistoryDate', () => {
  it('is the earliest counted entry', () => {
    const entries = [expense('2026-11-03', 1), expense('2026-10-02', 1)];
    expect(firstHistoryDate(entries)).toBe('2026-10-02');
    expect(firstHistoryDate([])).toBeNull();
  });

  it('ignores a backdated asset purchase, which is not when you started logging', () => {
    const entries = [
      expense('2019-03-01', 1, ASSET_PURCHASES_CATEGORY_ID),
      expense('2026-12-20', 1),
    ];
    expect(firstHistoryDate(entries)).toBe('2026-12-20');
  });

  // Averages are of spending, so backfilled income would leave months that look free.
  it('ignores backdated income', () => {
    const entries = [assetIncome('2026-09-01', 1, 'fd'), expense('2026-12-18', 1)];
    expect(firstHistoryDate(entries)).toBe('2026-12-18');
  });
});

describe('essentialCost', () => {
  const cost = (
    categories: Category[],
    entries: Entry[] = [],
    historyStart: string | null = null,
    month = '2026-12',
  ) => essentialCost({ categories, entries, month, historyStart });

  it('uses the budget alone when there is no history', () => {
    expect(cost([rent]).totalPaise).toBe(rs(12_000));
  });

  it('uses actual spend alone when there is no budget', () => {
    const entries = [expense('2026-11-10', rs(7_000))];
    expect(cost([food], entries, '2026-11').totalPaise).toBe(rs(7_000));
  });

  it('takes the larger of budget and the 3-month average', () => {
    const entries = ['2026-09-01', '2026-10-01', '2026-11-01'].map((d) =>
      expense(d, rs(15_000), 'rent'),
    );
    expect(cost([rent], entries, '2026-09').items).toEqual([
      {
        id: 'rent',
        label: 'Rent',
        paise: rs(15_000),
        budgetPaise: rs(12_000),
        averagePaise: rs(15_000),
      },
    ]);
  });

  it('averages only the 3 complete months before, never the month itself', () => {
    const entries = [
      expense('2026-08-01', rs(90_000)),
      expense('2026-09-01', rs(3_000)),
      expense('2026-10-01', rs(6_000)),
      expense('2026-11-01', rs(9_000)),
      expense('2026-12-01', rs(90_000)),
    ];
    expect(cost([food], entries, '2026-08').totalPaise).toBe(rs(6_000));
  });

  it('averages over the months that exist, counting quiet months as zero', () => {
    const entries = [expense('2026-10-02', rs(9_000))];
    expect(cost([food], entries, '2026-10').totalPaise).toBe(rs(4_500));
  });

  it('rounds an average to whole paise', () => {
    const entries = [expense('2026-09-01', 100)];
    expect(cost([food], entries, '2026-09').totalPaise).toBe(33);
  });

  it('leaves out categories that are not essential, archived, deleted or for income', () => {
    const others = [
      category({ id: 'a', isEssential: false, monthlyBudgetPaise: 1 }),
      category({ id: 'b', archived: true, monthlyBudgetPaise: 1 }),
      category({ id: 'c', deletedAt: '2026-01-01T00:00:00.000Z', monthlyBudgetPaise: 1 }),
      category({ id: 'd', kind: 'income', monthlyBudgetPaise: 1 }),
    ];
    expect(cost(others)).toEqual({ totalPaise: 0, items: [] });
  });

  it('keeps an archived category in a month where it was actually paid', () => {
    const oldRent = category({ id: 'rent', archived: true, monthlyBudgetPaise: rs(12_000) });
    const entries = [expense('2026-06-01', rs(12_000), 'rent')];
    expect(cost([oldRent], entries, null, '2026-06').totalPaise).toBe(rs(12_000));
    expect(cost([oldRent], entries, null, '2026-07').totalPaise).toBe(0);
  });

  it('never counts Asset purchases as an essential', () => {
    const purchases = category({ id: ASSET_PURCHASES_CATEGORY_ID, monthlyBudgetPaise: 100 });
    expect(cost([purchases]).items).toEqual([]);
  });

  it('works across February in a leap year', () => {
    const entries = [expense('2028-02-29', rs(900))];
    expect(cost([food], entries, '2028-02', '2028-03').totalPaise).toBe(rs(900));
  });
});

describe('freedomRatio', () => {
  const ratio = (month: string, entries: Entry[], categories = [rent]) =>
    freedomRatio({ categories, entries, month, historyStart: '2026-09' });

  it('is asset net income over essential cost', () => {
    expect(ratio('2026-12', [assetIncome('2026-12-01', rs(6_000))])).toEqual({
      status: 'ok',
      percent: 50,
      assetNetPaise: rs(6_000),
      essentialPaise: rs(12_000),
    });
  });

  it('can be negative', () => {
    expect(ratio('2026-12', [assetCost('2026-12-01', rs(3_000))])).toMatchObject({ percent: -25 });
  });

  it('rounds down so it never claims more than was earned', () => {
    expect(ratio('2026-12', [assetIncome('2026-12-01', rs(12_000) - 1)])).toMatchObject({
      percent: 99,
    });
  });

  it.each([29, 57, 58])('shows exactly %i percent, not one less from float rounding', (percent) => {
    const income = assetIncome('2026-12-01', (rs(12_000) * percent) / 100);
    expect(ratio('2026-12', [income])).toMatchObject({ percent });
  });

  it('asks for essentials when there are none', () => {
    expect(ratio('2026-12', [], [])).toEqual({ status: 'no-essentials' });
  });

  it("uses that month's essential cost for a past month", () => {
    const entries = [
      expense('2026-09-01', rs(20_000), 'rent'),
      expense('2026-10-01', rs(20_000), 'rent'),
      expense('2026-11-01', rs(50_000), 'rent'),
    ];
    expect(ratio('2026-11', entries)).toMatchObject({ essentialPaise: rs(20_000) });
    expect(ratio('2026-12', entries)).toMatchObject({ essentialPaise: rs(30_000) });
  });

  it('agrees with the coverage stack between 0 and 100%', () => {
    const entries = [assetIncome('2026-12-01', rs(7_777))];
    const { items } = essentialCost({
      categories: [rent],
      entries,
      month: '2026-12',
      historyStart: null,
    });
    expect(ratio('2026-12', entries)).toMatchObject({
      percent: allocateCoverage(items, rs(7_777)).percent,
    });
  });
});
