/** What the asset screens need to work out, kept apart from how they look. */
import type { AssetRecord } from '@asset-manager/contracts';
import {
  addMonths,
  countedIn,
  formatMonth,
  formatPercent,
  monthOf,
  monthRange,
  sum,
  type AnnualYield,
  type DateString,
  type Entry,
  type Payback,
} from '@asset-manager/core';

export type AssetType = AssetRecord['type'];

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  fixed_deposit: 'Fixed deposit',
  property: 'Property',
  freelance: 'Freelance client',
  business: 'Business',
  shares: 'Shares',
  equipment: 'Equipment',
  other: 'Other',
};

/** "8.4% a year", to one decimal place. */
export function yieldText(result: AnnualYield | null): string {
  return result === null
    ? 'Not enough data'
    : `${formatPercent(Math.round(result.percent * 10) / 10)} a year`;
}

function timeLeft(months: number): string {
  if (months === 1) return '1 month';
  return months < 24 ? `${months} months` : `${Math.ceil(months / 12)} years`;
}

export function describePayback(payback: Payback): { headline: string; detail: string } {
  if (payback.status === 'paid-back') {
    return { headline: `Paid back in ${formatMonth(payback.month)}`, detail: '' };
  }
  const percent = Math.max(0, Math.floor(payback.progress * 100));
  const headline = `${percent}% paid back`;
  switch (payback.status) {
    case 'paying-back':
      return {
        headline,
        detail: `About ${timeLeft(payback.monthsLeft)} to go at the current rate`,
      };
    case 'not-paying-back':
      return { headline, detail: 'Not paying back at the current rate' };
    case 'not-enough-data':
      return { headline, detail: 'An estimate appears after your first full month' };
  }
}

/** Months shown in the chart, this one included. */
const CHART_MONTHS = 12;

/** Income and cost for each of the last 12 months since the first one with either, newest first. */
export function monthlyRows(entries: readonly Entry[], assetId: string, today: DateString) {
  const current = monthOf(today);
  const rows = monthRange(addMonths(current, 1 - CHART_MONTHS), current).map((month) => {
    const own = countedIn(entries, month).filter((e) => e.assetId === assetId);
    const total = (kind: 'income' | 'asset_cost') =>
      sum(own.filter((e) => e.kind === kind).map((e) => e.amountPaise));
    return {
      key: month,
      label: formatMonth(month),
      values: [total('income'), total('asset_cost')],
    };
  });
  const first = rows.findIndex((row) => row.values.some((value) => value > 0));
  return first < 0 ? [] : rows.slice(first).reverse();
}
