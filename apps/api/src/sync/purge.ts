/** Removes rows deleted long ago (plan section 7, point 5). */
import { SYNC_TABLES, type SyncTable } from '@asset-manager/contracts';
import { sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { lockUser } from '../auth/account';
import type { Db } from '../db/client';
import { entries, recurringRules } from '../db/schema';
import { lockSync, TABLES } from './records';

export const TOMBSTONE_DAYS = 180;

/**
 * The columns that point at each table's rows. A new synced table has to be listed here to
 * compile. A deleted parent that something still points at is kept.
 */
const POINTED_AT_BY: Record<SyncTable, AnyPgColumn[]> = {
  categories: [entries.categoryId, recurringRules.categoryId],
  assets: [entries.assetId, recurringRules.assetId],
  liabilities: [entries.liabilityId, recurringRules.liabilityId],
  recurringRules: [entries.recurringRuleId],
  entries: [],
  cashSnapshots: [],
};
/** The reverse of the order parents are written in: children first. */
const CHILDREN_FIRST = [...SYNC_TABLES].reverse();

const unused = (column: AnyPgColumn) =>
  sql`not exists (select 1 from ${column.table} c where c.user_id = p.user_id and c.${sql.identifier(column.name)} = p.id)`;

const rowsOf = async <T>(db: Db, query: SQL) =>
  ((await db.execute(query)) as unknown as { rows: T[] }).rows;

/** One person's failure is reported and the rest are still purged. */
export async function purgeTombstones(db: Db, onError: (error: unknown) => void) {
  const before = new Date(Date.now() - TOMBSTONE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const owners = await rowsOf<{ user_id: string }>(
    db,
    sql.join(
      CHILDREN_FIRST.map(
        (table) => sql`select user_id from ${TABLES[table]} where deleted_at < ${before}`,
      ),
      sql` union `,
    ),
  );

  for (const { user_id: userId } of owners) {
    try {
      await purgeOne(db, userId, before);
    } catch (error) {
      onError(error);
    }
  }
}

function purgeOne(db: Db, userId: string, before: string) {
  return db.transaction(async (tx) => {
    // Alone on the user's row, as it is updated below.
    if (!(await lockUser(tx, userId))) return;
    await lockSync(tx, userId, 'write');
    let highest = 0;
    for (const table of CHILDREN_FIRST) {
      const where = sql.join(
        [
          sql`p.user_id = ${userId}`,
          sql`p.deleted_at < ${before}`,
          ...POINTED_AT_BY[table].map(unused),
        ],
        sql` and `,
      );
      const gone = await rowsOf<{ server_version: string | number }>(
        tx,
        sql`delete from ${TABLES[table]} p where ${where} returning p.server_version`,
      );
      for (const row of gone) highest = Math.max(highest, Number(row.server_version));
    }
    await tx.execute(
      sql`update users set purged_version = greatest(purged_version, ${highest}) where id = ${userId}`,
    );
  });
}
