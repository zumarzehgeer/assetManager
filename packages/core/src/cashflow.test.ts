import { describe, expect, it } from 'vitest';

import { assetNet, assetNetIncome, monthTotals } from './cashflow';
import { ASSET_PURCHASES_CATEGORY_ID } from './model';
import { assetCost, assetIncome, expense, otherIncome, payment, rs } from './testing/fixtures';

describe('monthTotals', () => {
  it('is all zeros for an empty month', () => {
    expect(monthTotals([], '2026-12')).toEqual({ incomePaise: 0, outgoPaise: 0, netPaise: 0 });
  });

  it('handles a month with only expenses', () => {
    const entries = [expense('2026-12-01', rs(500)), expense('2026-12-31', rs(250))];
    expect(monthTotals(entries, '2026-12')).toEqual({
      incomePaise: 0,
      outgoPaise: rs(750),
      netPaise: -rs(750),
    });
  });

  it('counts every kind of money out', () => {
    const entries = [
      otherIncome('2026-12-01', rs(50_000)),
      assetIncome('2026-12-02', rs(6_000)),
      expense('2026-12-03', rs(1_000)),
      assetCost('2026-12-04', rs(500)),
      payment('2026-12-05', rs(6_200)),
    ];
    expect(monthTotals(entries, '2026-12')).toEqual({
      incomePaise: rs(56_000),
      outgoPaise: rs(7_700),
      netPaise: rs(48_300),
    });
  });

  it('ignores deleted, pending and skipped entries, and other months', () => {
    const entries = [
      { ...expense('2026-12-01', rs(1)), deletedAt: '2026-12-02T00:00:00.000Z' },
      { ...expense('2026-12-01', rs(2)), status: 'pending' as const },
      { ...expense('2026-12-01', rs(3)), status: 'skipped' as const },
      expense('2026-11-30', rs(4)),
      expense('2027-01-01', rs(5)),
    ];
    expect(monthTotals(entries, '2026-12').outgoPaise).toBe(0);
  });

  it('stays exact at ₹10 crore', () => {
    const tenCrore = rs(10_00_00_000);
    const entries = [otherIncome('2026-12-01', tenCrore), otherIncome('2026-12-01', tenCrore + 1)];
    expect(monthTotals(entries, '2026-12').incomePaise).toBe(2 * tenCrore + 1);
  });
});

describe('asset net', () => {
  const entries = [
    assetIncome('2026-12-01', rs(1_000)),
    assetCost('2026-12-02', rs(4_000)),
    assetIncome('2026-12-03', rs(15_000), 'client'),
    otherIncome('2026-12-04', rs(50_000)),
    expense('2026-12-05', rs(80_000), ASSET_PURCHASES_CATEGORY_ID),
  ];

  it('can be negative', () => {
    expect(assetNet(entries, 'room', '2026-12')).toBe(-rs(3_000));
  });

  it('adds up every asset, and ignores salary and asset purchases', () => {
    expect(assetNetIncome(entries, '2026-12')).toBe(rs(12_000));
  });
});
