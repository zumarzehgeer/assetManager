import { describe, expect, it } from 'vitest';

import { ASSET_PURCHASES_CATEGORY_ID } from './model';
import { runway, type RunwayInput } from './runway';
import {
  assetCost,
  category,
  expense,
  liability,
  otherIncome,
  payment,
  rs,
  rule,
  snapshot,
} from './testing/fixtures';

const TODAY = '2026-12-15';
const essentials = [category({ id: 'rent', monthlyBudgetPaise: rs(20_000) })];

function input(over: Partial<RunwayInput> = {}): RunwayInput {
  return {
    snapshots: [snapshot()],
    entries: [],
    categories: essentials,
    liabilities: [],
    rules: [],
    historyStart: null,
    today: TODAY,
    ...over,
  };
}

function ok(over: Partial<RunwayInput> = {}) {
  const result = runway(input(over));
  if (result.status !== 'ok') throw new Error(`expected a runway, got ${result.status}`);
  return result;
}

describe('cash now', () => {
  it('asks for a balance when there is no snapshot', () => {
    expect(runway(input({ snapshots: [] }))).toEqual({ status: 'no-snapshot' });
    const deleted = snapshot({ deletedAt: '2026-12-02T00:00:00.000Z' });
    expect(runway(input({ snapshots: [deleted] }))).toEqual({ status: 'no-snapshot' });
  });

  it('starts from the latest snapshot', () => {
    const snapshots = [
      snapshot({ amountPaise: rs(5), date: '2026-12-10', createdAt: '2026-12-10T08:00:00.000Z' }),
      snapshot({ amountPaise: rs(9), date: '2026-12-10', createdAt: '2026-12-10T09:00:00.000Z' }),
      snapshot({ amountPaise: rs(1), date: '2026-11-01', createdAt: '2026-12-11T09:00:00.000Z' }),
    ];
    expect(ok({ snapshots }).cashPaise).toBe(rs(9));
  });

  it('applies entries after the snapshot, splitting the snapshot day by creation time', () => {
    const entries = [
      expense('2026-11-30', rs(1)),
      { ...expense('2026-12-01', rs(10)), createdAt: '2026-12-01T08:59:59.000Z' },
      { ...expense('2026-12-01', rs(100)), createdAt: '2026-12-01T09:00:01.000Z' },
      otherIncome('2026-12-02', rs(1_000)),
    ];
    expect(ok({ entries }).cashPaise).toBe(rs(240_000) - rs(100) + rs(1_000));
  });

  it('flags a snapshot older than 31 days as stale', () => {
    expect(ok({ snapshots: [snapshot({ date: '2026-11-14' })] }).isStale).toBe(false);
    expect(ok({ snapshots: [snapshot({ date: '2026-11-13' })] }).isStale).toBe(true);
  });
});

describe('essentials-only runway', () => {
  it('divides cash by essentials plus loans minus reliable income', () => {
    const result = ok({ liabilities: [liability()], rules: [rule()] });
    // burn = 20,000 + 6,000 − 8,000 = 18,000; 13.33 months = 405 days
    expect(result.essentialCostPaise).toBe(rs(20_000));
    expect(result.liabilityOutgoPaise).toBe(rs(6_000));
    expect(result.reliableIncomePaise).toBe(rs(8_000));
    expect(result.essential).toEqual({
      status: 'lasts',
      months: rs(240_000) / rs(18_000),
      date: '2028-01-24',
    });
  });

  it('counts only active, reliable income rules', () => {
    const rules = [
      rule({ isReliable: false }),
      rule({ isActive: false }),
      rule({ kind: 'expense' }),
      rule({ deletedAt: '2026-01-01T00:00:00.000Z' }),
    ];
    expect(ok({ rules }).reliableIncomePaise).toBe(0);
  });

  it('is not running down when income covers the burn', () => {
    expect(ok({ rules: [rule({ amountPaise: rs(20_000) })] }).essential).toEqual({
      status: 'not-running-down',
    });
  });

  it('treats an absurdly long runway as not running down', () => {
    const result = ok({ rules: [rule({ amountPaise: rs(20_000) - 1 })] });
    expect(result.essential).toEqual({ status: 'not-running-down' });
  });

  it('says out of cash when nothing is left, even if income covers the burn', () => {
    const entries = [expense('2026-12-02', rs(240_000))];
    const result = ok({ entries, rules: [rule({ amountPaise: rs(99_000) })] });
    expect(result.essential).toEqual({ status: 'out-of-cash' });
  });

  it('ignores reliable income that has not started yet', () => {
    const later = rule({ startDate: '2027-06-01', amountPaise: rs(100_000) });
    expect(ok({ rules: [later] }).reliableIncomePaise).toBe(0);
    expect(ok({ rules: [rule({ startDate: TODAY })] }).reliableIncomePaise).toBe(rs(8_000));
  });

  it('says out of cash even before essentials are set', () => {
    const entries = [expense('2026-12-02', rs(250_000))];
    expect(ok({ entries, categories: [] }).essential).toEqual({ status: 'out-of-cash' });
  });

  it('looks forward, so an archived category stops counting even if paid this month', () => {
    const old = category({ id: 'old', archived: true, monthlyBudgetPaise: rs(5_000) });
    const result = ok({
      categories: [...essentials, old],
      entries: [expense('2026-12-02', rs(5_000), 'old')],
    });
    expect(result.essentialCostPaise).toBe(rs(20_000));
  });

  it('asks for essentials rather than claiming money never runs out', () => {
    expect(ok({ categories: [] }).essential).toEqual({ status: 'no-essentials' });
  });
});

describe('full-spending runway', () => {
  it('is hidden with less than a month of history', () => {
    expect(ok().full).toBeNull();
    expect(ok().averageOutgoPaise).toBeNull();
    expect(ok({ historyStart: '2026-12' }).full).toBeNull();
  });

  it('counts EMIs and asset costs in usual spending, less reliable income', () => {
    const entries = [
      expense('2026-11-01', rs(10_000)),
      payment('2026-11-02', rs(6_000)),
      assetCost('2026-11-03', rs(4_000)),
    ];
    const result = ok({ entries, historyStart: '2026-11', rules: [rule()] });
    expect(result.averageOutgoPaise).toBe(rs(20_000));
    // burn = 20,000 − 8,000 = 12,000
    expect(result.full).toMatchObject({ months: 20 });
  });

  it('averages complete months only, leaving out asset purchases', () => {
    const entries = [
      expense('2026-10-01', rs(20_000)),
      expense('2026-11-01', rs(40_000)),
      expense('2026-11-02', rs(500_000), ASSET_PURCHASES_CATEGORY_ID),
      expense('2026-12-02', rs(90_000)),
    ];
    const result = ok({ entries, historyStart: '2026-10' });
    expect(result.averageOutgoPaise).toBe(rs(30_000));
    // cash = 2,40,000 − 90,000 spent after the snapshot
    expect(result.full).toMatchObject({ status: 'lasts', months: 5 });
  });
});
