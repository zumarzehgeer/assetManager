/**
 * Reads. Each returns a query that can be awaited, or watched with `useLiveQuery` (hooks.ts).
 * Deleted rows are never returned.
 */
import { ASSET_PURCHASES_CATEGORY_ID, type DateString, type Month } from '@asset-manager/core';
import { and, asc, desc, eq, gte, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm';

import {
  assets,
  cashSnapshots,
  categories,
  entries,
  liabilities,
  recurringRules,
  settings,
} from './schema';
import type { SettingKey } from './settings';
import type { Db } from './types';

/** Includes archived ones, which past entries still point at. */
export const categoriesQuery = (db: Db) =>
  db
    .select()
    .from(categories)
    .where(isNull(categories.deletedAt))
    .orderBy(asc(categories.sortOrder), asc(categories.name));

export const assetsQuery = (db: Db) =>
  db.select().from(assets).where(isNull(assets.deletedAt)).orderBy(asc(assets.name));

export const liabilitiesQuery = (db: Db) =>
  db.select().from(liabilities).where(isNull(liabilities.deletedAt)).orderBy(asc(liabilities.name));

export const recurringRulesQuery = (db: Db) =>
  db
    .select()
    .from(recurringRules)
    .where(isNull(recurringRules.deletedAt))
    .orderBy(asc(recurringRules.createdAt));

/** Repeating entries waiting to be confirmed or skipped, oldest first. */
export const pendingEntriesQuery = (db: Db) =>
  db
    .select()
    .from(entries)
    .where(and(isNull(entries.deletedAt), eq(entries.status, 'pending')))
    .orderBy(asc(entries.date), asc(entries.createdAt));

/** What a rule has already created or been linked to, deleted ones included. */
export const ruleEntriesQuery = (db: Db, ruleId: string) =>
  db
    .select({ id: entries.id, date: entries.date, createdAt: entries.createdAt })
    .from(entries)
    .where(eq(entries.recurringRuleId, ruleId));

/** Every entry ever, oldest first. */
export const allEntriesQuery = (db: Db) =>
  db
    .select()
    .from(entries)
    .where(isNull(entries.deletedAt))
    .orderBy(asc(entries.date), asc(entries.createdAt));

/** Newest first. */
export const cashSnapshotsQuery = (db: Db) =>
  db
    .select()
    .from(cashSnapshots)
    .where(isNull(cashSnapshots.deletedAt))
    .orderBy(desc(cashSnapshots.date), desc(cashSnapshots.createdAt));

export const settingQuery = (db: Db, key: SettingKey) =>
  db.select().from(settings).where(eq(settings.key, key));

/** One entry, unless it has been deleted. */
export const entryQuery = (db: Db, id: string) =>
  db
    .select()
    .from(entries)
    .where(and(eq(entries.id, id), isNull(entries.deletedAt)));

const newestFirst = [desc(entries.date), desc(entries.createdAt)];

/** Everything logged against one asset, newest first. */
export const assetEntriesQuery = (db: Db, id: string) =>
  db
    .select()
    .from(entries)
    .where(and(isNull(entries.deletedAt), eq(entries.assetId, id)))
    .orderBy(...newestFirst);

/** Any one entry pointing at this asset or loan. */
export const linkedEntryQuery = (db: Db, link: 'assetId' | 'liabilityId', id: string) =>
  db
    .select({ id: entries.id })
    .from(entries)
    .where(and(isNull(entries.deletedAt), eq(entries[link], id)))
    .limit(1);

/** Every payment against any loan, however old: a balance counts all those after its date. */
export const liabilityPaymentsQuery = (db: Db) =>
  db
    .select()
    .from(entries)
    .where(and(isNull(entries.deletedAt), isNotNull(entries.liabilityId)));

export const entriesSinceQuery = (db: Db, from: DateString) =>
  db
    .select()
    .from(entries)
    .where(and(isNull(entries.deletedAt), gte(entries.date, from)))
    .orderBy(...newestFirst);

export const entriesInMonthQuery = (db: Db, month: Month) =>
  db
    .select()
    .from(entries)
    .where(
      and(
        isNull(entries.deletedAt),
        gte(entries.date, `${month}-01`),
        lte(entries.date, `${month}-31`),
      ),
    )
    .orderBy(...newestFirst);

/** The SQL form of `isCounted` in core. */
const counted = and(eq(entries.status, 'confirmed'), isNull(entries.deletedAt));

/** The SQL form of `firstHistoryDate` in core, over all time. */
export const firstHistoryDateQuery = (db: Db) =>
  db
    .select({ date: sql<string | null>`min(${entries.date})`.as('first_date') })
    .from(entries)
    .where(
      and(
        counted,
        ne(entries.kind, 'income'),
        or(isNull(entries.categoryId), ne(entries.categoryId, ASSET_PURCHASES_CATEGORY_ID)),
      ),
    );

const entryMonth = sql<string>`substr(${entries.date}, 1, 7)`;

/** Every asset's net for every month it has entries, over all time (for yield and payback). */
export const assetMonthTotalsQuery = (db: Db) =>
  db
    .select({
      assetId: sql<string>`${entries.assetId}`.as('asset'),
      month: entryMonth.as('month'),
      netPaise:
        sql<number>`sum(case when ${entries.kind} = 'income' then ${entries.amountPaise} else -${entries.amountPaise} end)`.as(
          'net_paise',
        ),
    })
    .from(entries)
    .where(and(counted, isNotNull(entries.assetId)))
    .groupBy(entries.assetId, entryMonth);

/** Reshapes those rows into the maps `annualYield` and `payback` take, one per asset. */
export function toMonthlyNets(
  rows: readonly { assetId: string; month: string; netPaise: number }[],
): Map<string, Map<Month, number>> {
  const nets = new Map<string, Map<Month, number>>();
  for (const row of rows) {
    const months = nets.get(row.assetId) ?? new Map<Month, number>();
    nets.set(row.assetId, months.set(row.month, row.netPaise));
  }
  return nets;
}
