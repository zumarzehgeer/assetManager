import { describe, expect, it } from 'vitest';

import { isActiveLiability, liabilityBalance, monthlyLiabilityOutgo } from './liabilities';
import { liability, payment, rs } from './testing/fixtures';

const TODAY = '2026-12-15';

describe('liabilityBalance', () => {
  const car = liability({ balancePaise: rs(10_000), balanceAsOf: '2026-11-01' });

  it('subtracts payments dated after the balance was entered', () => {
    const entries = [
      payment('2026-10-31', rs(1_000)),
      payment('2026-11-01', rs(1_000)),
      payment('2026-11-02', rs(2_000)),
      payment('2026-12-01', rs(500), 'phone'),
      { ...payment('2026-12-01', rs(900)), status: 'pending' as const },
    ];
    expect(liabilityBalance(car, entries)).toBe(rs(8_000));
  });

  it('never goes below zero', () => {
    expect(liabilityBalance(car, [payment('2026-12-01', rs(50_000))])).toBe(0);
  });
});

describe('active liabilities', () => {
  it('counts one that is active, unexpired and still owed', () => {
    expect(isActiveLiability(liability(), TODAY)).toBe(true);
    expect(isActiveLiability(liability({ endsOn: TODAY }), TODAY)).toBe(true);
  });

  it.each([
    ['switched off', liability({ isActive: false })],
    ['past its end date', liability({ endsOn: '2026-12-14' })],
    ['deleted', liability({ deletedAt: '2026-01-01T00:00:00.000Z' })],
  ])('drops one that is %s', (_, item) => {
    expect(isActiveLiability(item, TODAY)).toBe(false);
  });

  it('drops one that is paid off, and one past its end date, from the monthly total', () => {
    const liabilities = [
      liability({ id: 'car', monthlyPaymentPaise: rs(6_000) }),
      liability({ id: 'paid', balancePaise: 0, monthlyPaymentPaise: rs(2_000) }),
      liability({ id: 'old', endsOn: '2026-01-31', monthlyPaymentPaise: rs(999) }),
    ];
    expect(monthlyLiabilityOutgo(liabilities, TODAY)).toBe(rs(6_000));
  });

  it('keeps one whose payments add up to the balance, as part of them was interest', () => {
    const car = liability({ balancePaise: rs(10_000), balanceAsOf: '2026-11-01' });
    expect(liabilityBalance(car, [payment('2026-12-01', rs(10_000))])).toBe(0);
    expect(isActiveLiability(car, TODAY)).toBe(true);
  });
});
