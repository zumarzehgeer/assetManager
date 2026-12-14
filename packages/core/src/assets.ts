/**
 * Per-asset yield, payback and ranking (plan 5.5). Averages use complete months only (F20).
 *
 * Yield and payback take monthly nets rather than entries, so the app can work them out
 * from an all-time `GROUP BY month` query without loading every entry.
 */
import { isCounted, signedPaise, sum } from './cashflow';
import { addMonths, monthOf, monthRange, type DateString, type Month } from './dates';
import type { Asset, Entry } from './model';
import type { Paise } from './money';

/** Yield looks back at most a year, and needs at least a quarter to mean anything. */
const YIELD_MAX_MONTHS = 12;
const YIELD_MIN_MONTHS = 3;
/** Payback is projected from your recent pace. */
const PAYBACK_AVERAGE_MONTHS = 3;
const MONTHS_PER_YEAR = 12;

export type MonthlyNets = ReadonlyMap<Month, Paise>;

/** Income minus costs for one asset, for each month that has entries. */
export function assetMonthlyNets(entries: readonly Entry[], assetId: string): Map<Month, Paise> {
  const nets = new Map<Month, Paise>();
  for (const e of entries) {
    if (!isCounted(e) || e.assetId !== assetId) continue;
    const month = monthOf(e.date);
    nets.set(month, (nets.get(month) ?? 0) + signedPaise(e));
  }
  return nets;
}

/** The complete months since the asset's first entry, newest `limit` of them. */
function completeMonths(nets: MonthlyNets, today: DateString, limit: number): Month[] {
  const first = [...nets.keys()].sort()[0];
  if (first === undefined) return [];
  return monthRange(first, addMonths(monthOf(today), -1)).slice(-limit);
}

const netOver = (nets: MonthlyNets, months: readonly Month[]): Paise =>
  sum(months.map((m) => nets.get(m) ?? 0));

export interface AnnualYield {
  /** Yearly net income as a percentage of the current value. */
  percent: number;
  /** How many complete months it is based on (3 to 12). */
  months: number;
}

/** Null means "Not enough data": no value set, or fewer than 3 complete months (F4). */
export function annualYield(
  asset: Asset,
  nets: MonthlyNets,
  today: DateString,
): AnnualYield | null {
  const months = completeMonths(nets, today, YIELD_MAX_MONTHS);
  const value = asset.currentValuePaise ?? 0;
  if (value <= 0 || months.length < YIELD_MIN_MONTHS) return null;
  const percent = (netOver(nets, months) * MONTHS_PER_YEAR * 100) / (months.length * value);
  return { percent, months: months.length };
}

export type Payback =
  /** `progress` is all-time net over purchase cost; 1 or more means paid back. */
  | { status: 'paid-back'; progress: number; month: Month }
  | { status: 'paying-back'; progress: number; monthsLeft: number }
  | { status: 'not-paying-back'; progress: number }
  | { status: 'not-enough-data'; progress: number };

/** The month the running total last climbed to `target` and has stayed there since. */
function reachedIn(nets: MonthlyNets, target: Paise): Month | null {
  let total = 0;
  let reached: Month | null = null;
  for (const [month, net] of [...nets].sort(([a], [b]) => a.localeCompare(b))) {
    total += net;
    if (total < target) reached = null;
    else reached ??= month;
  }
  return reached;
}

/** Null when no purchase cost is set. */
export function payback(asset: Asset, nets: MonthlyNets, today: DateString): Payback | null {
  const cost = asset.purchaseCostPaise ?? 0;
  if (cost <= 0) return null;

  const total = netOver(nets, [...nets.keys()]);
  const progress = total / cost;
  const month = reachedIn(nets, cost);
  if (month !== null) return { status: 'paid-back', progress, month };

  const recent = completeMonths(nets, today, PAYBACK_AVERAGE_MONTHS);
  if (recent.length === 0) return { status: 'not-enough-data', progress };
  const average = netOver(nets, recent) / recent.length;
  if (average <= 0) return { status: 'not-paying-back', progress };
  return { status: 'paying-back', progress, monthsLeft: Math.ceil((cost - total) / average) };
}

/** The earliest date `rankAssets` needs: 12 complete months before this one. */
export const rankingStart = (today: DateString): DateString =>
  `${addMonths(monthOf(today), -MONTHS_PER_YEAR)}-01`;

export interface RankedAsset<T extends Asset = Asset> {
  asset: T;
  /** Net over the last 12 complete months. */
  yearNetPaise: Paise;
  thisMonthNetPaise: Paise;
}

/** Assets by 12-month net, best first; ties go to this month's net, then name. */
export function rankAssets<T extends Asset>(
  assets: readonly T[],
  entries: readonly Entry[],
  today: DateString,
): RankedAsset<T>[] {
  const current = monthOf(today);
  const year = monthRange(addMonths(current, -MONTHS_PER_YEAR), addMonths(current, -1));
  return assets
    .filter((a) => a.deletedAt === null)
    .map((asset) => {
      const nets = assetMonthlyNets(entries, asset.id);
      return {
        asset,
        yearNetPaise: netOver(nets, year),
        thisMonthNetPaise: nets.get(current) ?? 0,
      };
    })
    .sort(
      (a, b) =>
        b.yearNetPaise - a.yearNetPaise ||
        b.thisMonthNetPaise - a.thisMonthNetPaise ||
        a.asset.name.localeCompare(b.asset.name),
    );
}
