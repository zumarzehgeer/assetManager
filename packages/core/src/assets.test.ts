import { describe, expect, it } from 'vitest';

import { annualYield, assetMonthlyNets, payback, rankAssets, rankingStart } from './assets';
import { addMonths } from './dates';
import { ASSET_PURCHASES_CATEGORY_ID, type Entry } from './model';
import { asset, assetCost, assetIncome, expense, rs } from './testing/fixtures';

const TODAY = '2026-12-15';

/** `count` months of income ending in November 2026, the last complete month. */
const monthly = (count: number, amount: number, assetId = 'room') =>
  Array.from({ length: count }, (_, i) =>
    assetIncome(`${addMonths('2026-11', -i)}-01`, amount, assetId),
  );

describe('assetMonthlyNets', () => {
  it('nets income and costs per month for one asset', () => {
    const entries = [
      assetIncome('2026-11-01', rs(1_000)),
      assetCost('2026-11-02', rs(300)),
      assetIncome('2026-10-01', rs(50), 'client'),
      { ...assetIncome('2026-09-01', rs(9)), status: 'pending' as const },
    ];
    expect(assetMonthlyNets(entries, 'room')).toEqual(new Map([['2026-11', rs(700)]]));
  });
});

describe('annualYield', () => {
  const worth = asset({ currentValuePaise: rs(1_000_000) });
  const yieldOf = (entries: Entry[], a = worth) =>
    annualYield(a, assetMonthlyNets(entries, a.id), TODAY);

  it('is not shown with only 2 months of data', () => {
    expect(yieldOf(monthly(2, rs(6_000)))).toBeNull();
  });

  it('annualises 3 months of data', () => {
    expect(yieldOf(monthly(3, rs(6_000)))).toEqual({ percent: 7.2, months: 3 });
  });

  it('uses at most 12 of 14 months', () => {
    const entries = [...monthly(12, rs(6_000)), assetIncome('2025-10-01', rs(900_000))];
    expect(yieldOf(entries)).toEqual({ percent: 7.2, months: 12 });
  });

  it('leaves the current, partial month out', () => {
    const entries = [...monthly(3, rs(6_000)), assetIncome('2026-12-01', rs(900_000))];
    expect(yieldOf(entries)).toEqual({ percent: 7.2, months: 3 });
  });

  it('needs a value and some entries', () => {
    expect(yieldOf(monthly(6, rs(1)), asset())).toBeNull();
    expect(yieldOf(monthly(6, rs(1)), asset({ currentValuePaise: 0 }))).toBeNull();
    expect(yieldOf([])).toBeNull();
  });
});

describe('payback', () => {
  const bought = asset({ purchaseCostPaise: rs(60_000) });
  const paybackOf = (entries: Entry[], a = bought) =>
    payback(a, assetMonthlyNets(entries, a.id), TODAY);

  it('is not shown without a purchase cost', () => {
    expect(paybackOf(monthly(3, rs(1)), asset())).toBeNull();
    expect(paybackOf(monthly(3, rs(1)), asset({ purchaseCostPaise: 0 }))).toBeNull();
  });

  it('shows progress and the months left at the recent rate', () => {
    expect(paybackOf(monthly(3, rs(10_000)))).toEqual({
      status: 'paying-back',
      progress: 0.5,
      monthsLeft: 3,
    });
  });

  it('counts the current month in progress but not in the average', () => {
    const entries = [...monthly(3, rs(10_000)), assetIncome('2026-12-01', rs(24_000))];
    expect(paybackOf(entries)).toEqual({ status: 'paying-back', progress: 0.9, monthsLeft: 1 });
  });

  it('says when it was paid back', () => {
    expect(paybackOf(monthly(8, rs(10_000)))).toEqual({
      status: 'paid-back',
      progress: 80_000 / 60_000,
      month: '2026-09',
    });
  });

  it('uses the latest time it crossed the line if costs pulled it back under', () => {
    const entries = [
      assetIncome('2026-08-01', rs(60_000)),
      assetCost('2026-09-01', rs(10_000)),
      assetIncome('2026-11-01', rs(10_000)),
    ];
    expect(paybackOf(entries)).toMatchObject({ status: 'paid-back', month: '2026-11' });
  });

  it('is not changed by the purchase recorded as an expense', () => {
    const purchase = expense('2026-09-01', rs(60_000), ASSET_PURCHASES_CATEGORY_ID);
    expect(paybackOf([...monthly(3, rs(10_000)), purchase])).toMatchObject({ progress: 0.5 });
  });

  it('is not paying back when recent months lose money', () => {
    expect(paybackOf([assetCost('2026-11-01', rs(500))])).toMatchObject({
      status: 'not-paying-back',
    });
  });

  it('has not enough data before the first complete month', () => {
    expect(paybackOf([assetIncome('2026-12-01', rs(1_000))])).toMatchObject({
      status: 'not-enough-data',
    });
    expect(paybackOf([])).toEqual({ status: 'not-enough-data', progress: 0 });
  });
});

describe('rankAssets', () => {
  it('sorts by the last 12 complete months, then this month, then name', () => {
    const assets = [
      asset({ id: 'b', name: 'Beta' }),
      asset({ id: 'room', name: 'Room' }),
      asset({ id: 'a', name: 'Alpha' }),
      asset({ id: 'now', name: 'Zed' }),
      asset({ id: 'gone', deletedAt: '2026-01-01T00:00:00.000Z' }),
    ];
    const entries = [
      ...monthly(2, rs(100)),
      assetIncome('2025-11-01', rs(9_999), 'b'),
      assetIncome('2026-12-01', rs(5), 'now'),
    ];
    expect(rankAssets(assets, entries, TODAY).map((r) => [r.asset.id, r.yearNetPaise])).toEqual([
      ['room', rs(200)],
      ['now', 0],
      ['a', 0],
      ['b', 0],
    ]);
  });
});

describe('rankingStart', () => {
  it('reaches back 12 complete months', () => {
    expect(rankingStart('2026-12-15')).toBe('2025-12-01');
    expect(rankingStart('2027-01-01')).toBe('2026-01-01');
  });
});
