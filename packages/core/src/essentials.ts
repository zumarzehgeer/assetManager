/** Essential monthly cost and the freedom ratio (plan 5.3, D8). */
import { assetNetIncome, countedIn, isCounted, sum } from './cashflow';
import type { Essential } from './coverage';
import { addMonths, monthOf, monthRange, type DateString, type Month } from './dates';
import { ASSET_PURCHASES_CATEGORY_ID, type Category, type Entry } from './model';
import type { Paise } from './money';

/** How many complete months an average looks back over. */
const AVERAGE_MONTHS = 3;
/** Your first month counts only if you logged something by this day (F43). */
const FIRST_MONTH_CUTOFF_DAY = 5;

/**
 * The date your history begins: your earliest counted spending. The averages are of spending,
 * so income doesn't start it: backfilled interest would leave months that look free. Asset
 * purchases are left out too, as backdating one says nothing about when you started logging.
 */
export function firstHistoryDate(entries: readonly Entry[]): DateString | null {
  const dates = entries
    .filter(
      (e) => isCounted(e) && e.kind !== 'income' && e.categoryId !== ASSET_PURCHASES_CATEGORY_ID,
    )
    .map((e) => e.date);
  return dates.sort()[0] ?? null;
}

/**
 * The first month that is full enough to average. Pass `firstHistoryDate` (in the app, the
 * same rule as a `SELECT MIN(date)`), or null if there are none.
 */
export function historyStartMonth(firstEntryDate: DateString | null): Month | null {
  if (firstEntryDate === null) return null;
  const month = monthOf(firstEntryDate);
  const day = Number(firstEntryDate.slice(8, 10));
  return day <= FIRST_MONTH_CUTOFF_DAY ? month : addMonths(month, 1);
}

/** Up to 3 complete months before `month` that are part of your history, oldest first. */
export function averagingMonths(month: Month, historyStart: Month | null): Month[] {
  if (historyStart === null) return [];
  return monthRange(historyStart, addMonths(month, -1)).slice(-AVERAGE_MONTHS);
}

export interface EssentialItem extends Essential {
  budgetPaise: Paise | null;
  /** Average actual spend over the months before, or null with no history. */
  averagePaise: Paise | null;
}

export interface EssentialCost {
  totalPaise: Paise;
  /** One per essential category; `paise` is the larger of budget and average. */
  items: EssentialItem[];
}

export interface EssentialInput {
  categories: readonly Category[];
  entries: readonly Entry[];
  month: Month;
  historyStart: Month | null;
}

export function essentialCost({
  categories,
  entries,
  month,
  historyStart,
}: EssentialInput): EssentialCost {
  const months = averagingMonths(month, historyStart);
  const spending = months.flatMap((m) => countedIn(entries, m)).filter((e) => e.kind === 'expense');
  // Archiving a category must not rewrite the months in which you did pay it.
  const paidThisMonth = new Set(
    countedIn(entries, month)
      .filter((e) => e.kind === 'expense')
      .map((e) => e.categoryId),
  );

  const items = categories
    .filter(
      (c) =>
        c.kind === 'expense' &&
        c.isEssential &&
        c.deletedAt === null &&
        c.id !== ASSET_PURCHASES_CATEGORY_ID &&
        (!c.archived || paidThisMonth.has(c.id)),
    )
    .map((c) => {
      const spent = sum(spending.filter((e) => e.categoryId === c.id).map((e) => e.amountPaise));
      const averagePaise = months.length === 0 ? null : Math.round(spent / months.length);
      return {
        id: c.id,
        label: c.name,
        paise: Math.max(c.monthlyBudgetPaise ?? 0, averagePaise ?? 0),
        budgetPaise: c.monthlyBudgetPaise,
        averagePaise,
      };
    });

  return { totalPaise: sum(items.map((i) => i.paise)), items };
}

export type FreedomRatio =
  | { status: 'no-essentials' }
  | {
      status: 'ok';
      /** Whole percent, rounded down. Can be negative or above 100. */
      percent: number;
      assetNetPaise: Paise;
      essentialPaise: Paise;
    };

/** Asset net income as a share of that month's essential cost. */
export function freedomRatio(input: EssentialInput): FreedomRatio {
  const essentialPaise = essentialCost(input).totalPaise;
  if (essentialPaise === 0) return { status: 'no-essentials' };
  const assetNetPaise = assetNetIncome(input.entries, input.month);
  const percent = Math.floor((assetNetPaise * 100) / essentialPaise);
  return { status: 'ok', percent, assetNetPaise, essentialPaise };
}
