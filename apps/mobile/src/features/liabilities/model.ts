/** What the loans screens need to work out, kept apart from how they look. */
import {
  formatINR,
  formatMonth,
  isActiveLiability,
  liabilityBalance,
  monthOf,
  type DateString,
  type Entry,
  type Liability,
} from '@asset-manager/core';

export interface LoanSummary<T extends Liability> {
  loan: T;
  /** Approximate: the entered balance less payments logged since (F32). */
  balancePaise: number;
  /** Payments add up to the balance, which may only mean interest was counted: ask. */
  mayBePaidOff: boolean;
  /** Why it no longer counts each month, or null while it does. */
  finished: 'Paid off' | 'Ended' | 'Marked finished' | null;
}

export function summarise<T extends Liability>(
  loans: readonly T[],
  entries: readonly Entry[],
  today: DateString,
): LoanSummary<T>[] {
  return loans.map((loan) => {
    const balancePaise = liabilityBalance(loan, entries);
    const finished = isActiveLiability(loan, today)
      ? null
      : loan.balancePaise === 0
        ? 'Paid off'
        : loan.endsOn !== null && loan.endsOn < today
          ? 'Ended'
          : 'Marked finished';
    const mayBePaidOff = finished === null && balancePaise === 0;
    return { loan, balancePaise, mayBePaidOff, finished };
  });
}

/** "₹12,000 a month until March 2030". */
export function termsText(loan: Liability): string {
  const monthly = `${formatINR(loan.monthlyPaymentPaise)} a month`;
  return loan.endsOn === null ? monthly : `${monthly} until ${formatMonth(monthOf(loan.endsOn))}`;
}
