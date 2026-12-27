/** Takes a phone's changed rows (plan section 7, point 2). */
import {
  SYNC_TABLES,
  syncSchemas,
  type PushRequest,
  type PushResponse,
  type SyncTable,
} from '@asset-manager/contracts';
import { and, eq, getTableName, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';

import { lockUser } from '../auth/account';
import type { Db } from '../db/client';
import { accountDeleted } from '../errors';
import { forLog } from '../log';
import type { ReportError } from '../monitoring';
import { lockSync, nextVersion, TABLES, toRow } from './records';

/** How far ahead a phone's clock may be before its times are cut back. */
export const CLOCK_SKEW_MS = 5 * 60 * 1000;

type Result = PushResponse['results'][number];
type Pushed = PushRequest['rows'][number];

/** A link to a row that isn't there, which may arrive or be repaired later. */
const FOREIGN_KEY_VIOLATION = '23503';
const sqlState = (error: unknown) => (error as { cause?: { code?: string } }).cause?.code ?? '';

/** The database refusing this row's data, as opposed to being unable to take any row. */
const isBadRow = (error: unknown) => /^(22|23)/.test(sqlState(error));

const idOf = (row: unknown) => {
  const id = (row as { id?: unknown } | null)?.id;
  return typeof id === 'string' ? id : '';
};

async function writeRow(
  tx: Db,
  userId: string,
  { table, row }: Pushed,
  log: FastifyBaseLogger,
): Promise<Result['status']> {
  const parsed = syncSchemas[table].safeParse(row);
  if (!parsed.success) {
    // Which fields, never what was in them.
    const fields = parsed.error.issues.map((issue) => issue.path.join('.'));
    log.warn({ table, fields }, 'sync row did not validate');
    return 'invalid';
  }
  const record = toRow(table, parsed.data) as typeof TABLES.categories.$inferInsert;
  const latest = Date.now() + CLOCK_SKEW_MS;
  if (Date.parse(record.updatedAt) > latest) record.updatedAt = new Date().toISOString();

  const into = TABLES[table];
  const values = { ...record, userId, serverVersion: nextVersion() };
  try {
    // A savepoint, so a row the database refuses is undone on its own (F41).
    return await tx.transaction(async (one) => {
      const written = await one
        .insert(into)
        .values(values)
        .onConflictDoUpdate({
          target: [into.userId, into.id],
          set: values,
          // Last write wins.
          setWhere: sql`excluded.updated_at > ${into.updatedAt}`,
        })
        .returning({ id: into.id });
      if (written.length > 0) return 'accepted';
      // The phone may already have pulled past the newer copy; a new version sends it again.
      await one
        .update(into)
        .set({ serverVersion: nextVersion() })
        .where(and(eq(into.userId, userId), eq(into.id, record.id)));
      return 'rejected';
    });
  } catch (error) {
    if (!isBadRow(error)) throw error;
    log.warn({ table: getTableName(into), ...forLog(error) }, 'sync row refused');
    return sqlState(error) === FOREIGN_KEY_VIOLATION ? 'missing_parent' : 'invalid';
  }
}

/** One report for a whole push, with how many rows of each kind and never what was in them. */
function reportRefused(results: Result[], reportError: ReportError) {
  const counts = new Map<string, number>();
  for (const { table, status } of results) {
    if (status !== 'invalid' && status !== 'missing_parent') continue;
    const kind = `${table} ${status}`;
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  if (counts.size === 0) return;
  const kinds = [...counts].map(([kind, count]) => `${kind}: ${count}`).join(', ');
  reportError(new Error(`Sync rows refused (${kinds})`));
}

export async function pushRows(
  db: Db,
  userId: string,
  rows: Pushed[],
  log: FastifyBaseLogger,
  reportError: ReportError = () => undefined,
) {
  const results = await db.transaction(async (tx) => {
    // Waits for this to finish before the account can be deleted.
    if (!(await lockUser(tx, userId, 'share'))) throw accountDeleted();
    await lockSync(tx, userId, 'write');
    // Checked as each row is written, so a bad link fails that row and not the whole batch.
    await tx.execute(sql`set constraints all immediate`);

    // Parents first, whatever order they were sent in (F23).
    const rank = (table: SyncTable) => SYNC_TABLES.indexOf(table);
    const ordered = rows
      .map((pushed, at) => ({ pushed, at }))
      .sort((a, b) => rank(a.pushed.table) - rank(b.pushed.table));

    const results: Result[] = [];
    for (const { pushed, at } of ordered) {
      const status = await writeRow(tx, userId, pushed, log);
      results[at] = { table: pushed.table, id: idOf(pushed.row), status };
    }
    return results;
  });
  reportRefused(results, reportError);
  return results;
}
