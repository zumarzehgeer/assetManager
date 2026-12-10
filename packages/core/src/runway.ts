/** How long your cash lasts, as of today (plan 5.4, D7). */
import { countedIn, isCounted, signedPaise, sum } from './cashflow';
import { addDays, daysBetween, monthOf, type DateString, type Month } from './dates';
import { averagingMonths, essentialCost } from './essentials';
import { monthlyLiabilityOutgo } from './liabilities';
import {
  ASSET_PURCHASES_CATEGORY_ID,
  type CashSnapshot,
  type Category,
  type Entry,
  type Liability,
  type RecurringRule,
} from './model';
import type { Paise } from './money';

const DAYS_PER_MONTH = 30.44;
const STALE_AFTER_DAYS = 31;
/** Beyond a century a date means nothing; show "Not running down" instead. */
const MAX_MONTHS = 1200;

export type RunwayFigure =
  | { status: 'not-running-down' }
  | { status: 'out-of-cash' }
  | { status: 'lasts'; months: number; date: DateString };

export interface RunwayInput {
  snapshots: readonly CashSnapshot[];
  entries: readonly Entry[];
  categories: readonly Category[];
  liabilities: readonly Liability[];
  rules: readonly RecurringRule[];
  historyStart: Month | null;
  today: DateString;
}

export type Runway =
  | { status: 'no-snapshot' }
  | {
      status: 'ok';
      /** The snapshot plus everything logged since. */
      cashPaise: Paise;
      snapshotDate: DateString;
      /** The balance you typed in that day. */
      snapshotPaise: Paise;
      /** Money in minus money out since then. */
      sinceSnapshotPaise: Paise;
      /** The snapshot is old enough to ask for a fresh one. */
      isStale: boolean;
      /** On essentials only: the main figure. */
      essential: RunwayFigure | { status: 'no-essentials' };
      /** At your usual spending; null with no complete month of history. */
      full: RunwayFigure | null;
      /** What essentials and loans take from cash each month, after reliable income. */
      essentialBurnPaise: Paise;
      essentialCostPaise: Paise;
      liabilityOutgoPaise: Paise;
      reliableIncomePaise: Paise;
      averageOutgoPaise: Paise | null;
    };

function latestSnapshot(snapshots: readonly CashSnapshot[]): CashSnapshot | undefined {
  return snapshots
    .filter((s) => s.deletedAt === null)
    .sort(
      (a, b) => b.date.localeCompare(a.date) || Date.parse(b.createdAt) - Date.parse(a.createdAt),
    )[0];
}

/** Entries on the snapshot day count only if they were logged after it (F13). */
function isAfter(entry: Entry, snapshot: CashSnapshot): boolean {
  if (entry.date !== snapshot.date) return entry.date > snapshot.date;
  return Date.parse(entry.createdAt) > Date.parse(snapshot.createdAt);
}

function figure(cashPaise: Paise, burnPaise: Paise, today: DateString): RunwayFigure {
  if (cashPaise <= 0) return { status: 'out-of-cash' };
  const months = burnPaise <= 0 ? Infinity : cashPaise / burnPaise;
  if (months > MAX_MONTHS) return { status: 'not-running-down' };
  return { status: 'lasts', months, date: addDays(today, Math.floor(months * DAYS_PER_MONTH)) };
}

/** Average monthly outgo over recent complete months, without one-off asset purchases. */
function averageOutgo(
  entries: readonly Entry[],
  month: Month,
  historyStart: Month | null,
): Paise | null {
  const months = averagingMonths(month, historyStart);
  if (months.length === 0) return null;
  const outgo = months
    .flatMap((m) => countedIn(entries, m))
    .filter((e) => e.kind !== 'income' && e.categoryId !== ASSET_PURCHASES_CATEGORY_ID);
  return Math.round(sum(outgo.map((e) => e.amountPaise)) / months.length);
}

export function runway(input: RunwayInput): Runway {
  const { entries, categories, historyStart, today } = input;
  const snapshot = latestSnapshot(input.snapshots);
  if (!snapshot) return { status: 'no-snapshot' };

  const month = monthOf(today);
  const sinceSnapshotPaise = sum(
    entries.filter((e) => isCounted(e) && isAfter(e, snapshot)).map(signedPaise),
  );
  const cashPaise = snapshot.amountPaise + sinceSnapshotPaise;

  const essentialCostPaise = essentialCost({
    // Runway looks forward, so nothing archived is still a bill.
    categories: categories.filter((c) => !c.archived),
    entries,
    month,
    historyStart,
  }).totalPaise;
  const liabilityOutgoPaise = monthlyLiabilityOutgo(input.liabilities, entries, today);
  const reliableIncomePaise = sum(
    input.rules
      .filter(
        (r) =>
          r.kind === 'income' &&
          r.isReliable &&
          r.isActive &&
          r.deletedAt === null &&
          r.startDate <= today,
      )
      .map((r) => r.amountPaise),
  );
  const averageOutgoPaise = averageOutgo(entries, month, historyStart);
  const essentialBurnPaise = essentialCostPaise + liabilityOutgoPaise - reliableIncomePaise;

  return {
    status: 'ok',
    cashPaise,
    snapshotDate: snapshot.date,
    snapshotPaise: snapshot.amountPaise,
    sinceSnapshotPaise,
    isStale: daysBetween(snapshot.date, today) > STALE_AFTER_DAYS,
    // Without essentials the burn would be close to nothing and look endlessly safe.
    essential:
      essentialCostPaise === 0 && cashPaise > 0
        ? { status: 'no-essentials' }
        : figure(cashPaise, essentialBurnPaise, today),
    full:
      averageOutgoPaise === null
        ? null
        : figure(cashPaise, averageOutgoPaise - reliableIncomePaise, today),
    essentialBurnPaise: Math.max(0, essentialBurnPaise),
    essentialCostPaise,
    liabilityOutgoPaise,
    reliableIncomePaise,
    averageOutgoPaise,
  };
}
