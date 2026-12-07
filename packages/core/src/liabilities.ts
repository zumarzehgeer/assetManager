/** Loans and EMIs (plan 5.4 and 5.6). */
import { isCounted, sum } from './cashflow';
import type { DateString } from './dates';
import type { Entry, Liability } from './model';
import type { Paise } from './money';

/**
 * The balance you typed in, less payments dated after that day. Approximate, because
 * EMIs include interest (F32). Never below zero.
 */
export function liabilityBalance(liability: Liability, entries: readonly Entry[]): Paise {
  const paid = sum(
    entries
      .filter(
        (e) => isCounted(e) && e.liabilityId === liability.id && e.date > liability.balanceAsOf,
      )
      .map((e) => e.amountPaise),
  );
  return Math.max(0, liability.balancePaise - paid);
}

export function isActiveLiability(
  liability: Liability,
  entries: readonly Entry[],
  today: DateString,
): boolean {
  return (
    liability.deletedAt === null &&
    liability.isActive &&
    (liability.endsOn === null || liability.endsOn >= today) &&
    liabilityBalance(liability, entries) > 0
  );
}

/** What active loans take each month. */
export function monthlyLiabilityOutgo(
  liabilities: readonly Liability[],
  entries: readonly Entry[],
  today: DateString,
): Paise {
  return sum(
    liabilities
      .filter((l) => isActiveLiability(l, entries, today))
      .map((l) => l.monthlyPaymentPaise),
  );
}
