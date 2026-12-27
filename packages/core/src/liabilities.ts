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

/**
 * Whether it is still being paid. The balance you typed in decides, not the estimate: every
 * payment takes its interest off the estimate too, so that reaches zero years before the loan
 * is over. You say when it is paid off, by its balance or by switching it off.
 */
export function isActiveLiability(liability: Liability, today: DateString): boolean {
  return (
    liability.deletedAt === null &&
    liability.isActive &&
    (liability.endsOn === null || liability.endsOn >= today) &&
    liability.balancePaise > 0
  );
}

/** What active loans take each month. */
export function monthlyLiabilityOutgo(liabilities: readonly Liability[], today: DateString): Paise {
  return sum(
    liabilities.filter((l) => isActiveLiability(l, today)).map((l) => l.monthlyPaymentPaise),
  );
}
