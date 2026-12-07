/** What came in and went out in a month (plan 5.2 and 5.3). */
import { monthOf, type Month } from './dates';
import type { Entry } from './model';
import type { Paise } from './money';

/** Only confirmed, undeleted entries count anywhere (plan 5.2). */
export const isCounted = (entry: Entry): boolean =>
  entry.status === 'confirmed' && entry.deletedAt === null;

export const countedIn = (entries: readonly Entry[], month: Month): Entry[] =>
  entries.filter((e) => isCounted(e) && monthOf(e.date) === month);

/** Income is positive; every other kind is money out. */
export const signedPaise = (entry: Entry): Paise =>
  entry.kind === 'income' ? entry.amountPaise : -entry.amountPaise;

export const sum = (values: readonly Paise[]): Paise => values.reduce((a, b) => a + b, 0);

export interface MonthTotals {
  incomePaise: Paise;
  outgoPaise: Paise;
  /** Income minus outgo. Can be negative. */
  netPaise: Paise;
}

export function monthTotals(entries: readonly Entry[], month: Month): MonthTotals {
  const amounts = countedIn(entries, month).map(signedPaise);
  const incomePaise = sum(amounts.filter((a) => a > 0));
  const outgoPaise = -sum(amounts.filter((a) => a < 0)) || 0;
  return { incomePaise, outgoPaise, netPaise: incomePaise - outgoPaise };
}

/** One asset's income minus its costs in a month. */
export function assetNet(entries: readonly Entry[], assetId: string, month: Month): Paise {
  return sum(
    countedIn(entries, month)
      .filter((e) => e.assetId === assetId)
      .map(signedPaise),
  );
}

/**
 * Net income from all assets in a month. Only income and asset costs carry an asset,
 * so salary and "Asset purchases" expenses are never included (D5, F19).
 */
export function assetNetIncome(entries: readonly Entry[], month: Month): Paise {
  return sum(
    countedIn(entries, month)
      .filter((e) => e.assetId !== null)
      .map(signedPaise),
  );
}
