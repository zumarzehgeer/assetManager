/** The numbers Home shows for one month. All the arithmetic is core's. */
import {
  addMonths,
  allocateCoverage,
  assetNetIncome,
  essentialCost,
  historyStartMonth,
  monthOf,
  monthTotals,
  type Category,
  type DateString,
  type Entry,
  type Month,
} from '@asset-manager/core';

/**
 * The earliest entry Home needs for `month`: last month's figure averages the three months
 * before it.
 */
export const homeEntriesFrom = (month: Month): DateString => `${addMonths(month, -4)}-01`;

export interface HomeInput {
  categories: readonly Category[];
  /** At least everything since `homeEntriesFrom(month)`. */
  entries: readonly Entry[];
  month: Month;
  today: DateString;
  firstHistoryDate: DateString | null;
}

export function homeNumbers({ categories, entries, month, today, firstHistoryDate }: HomeInput) {
  const historyStart = historyStartMonth(firstHistoryDate);
  const input = { categories, entries, month, historyStart };
  const previous = addMonths(month, -1);

  // Early in a month the ratio is nearly nothing, so show last month's beside it (F21).
  // A month you only started logging near the end of would mislead (F43).
  let lastMonthPercent: number | null = null;
  if (month === monthOf(today) && historyStart !== null && historyStart <= previous) {
    const coverage = allocateCoverage(
      essentialCost({ ...input, month: previous }).items,
      assetNetIncome(entries, previous),
    );
    if (coverage.totalPaise > 0) lastMonthPercent = coverage.percent;
  }

  return {
    totals: monthTotals(entries, month),
    essentials: essentialCost(input).items,
    assetNetPaise: assetNetIncome(entries, month),
    lastMonthPercent,
  };
}
