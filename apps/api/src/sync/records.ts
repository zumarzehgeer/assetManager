/**
 * Between the records the phone sends (`@asset-manager/contracts`) and the server's rows. They
 * share property names; only the owner, the version and two formats differ.
 */
import type { SyncTable } from '@asset-manager/contracts';
import { sql, type SQL } from 'drizzle-orm';

import type { Db } from '../db/client';
import {
  assets,
  cashSnapshots,
  categories,
  entries,
  liabilities,
  recurringRules,
} from '../db/schema';

/**
 * Typed as one of them: every synced table has the columns sync itself touches, and each
 * record has been checked against its own table's schema before it is written.
 */
export type SyncedPgTable = typeof categories;

export const TABLES = {
  categories,
  assets,
  liabilities,
  recurringRules,
  entries,
  cashSnapshots,
} as unknown as Record<SyncTable, SyncedPgTable>;

/** Every write to a synced row takes a new one. */
export const nextVersion = () => sql<number>`nextval('server_version')`;

/**
 * Held to the end of the transaction. Writers take it alone, so one person's versions commit in
 * order; a pull shares it, so it can't read some tables from before a push and some from after.
 * Take the user's row first (`lockUser`), so that no two transactions wait on each other.
 */
export async function lockSync(tx: Db, userId: string, mode: 'write' | 'read') {
  const take: SQL = sql.raw(
    mode === 'write' ? 'pg_advisory_xact_lock' : 'pg_advisory_xact_lock_shared',
  );
  await tx.execute(sql`select ${take}(hashtextextended(${userId}, 0))`);
}

type Row = Record<string, unknown>;

/** A validated record, as the columns to write. */
export const toRow = (table: SyncTable, record: Row): Row =>
  table === 'recurringRules' && record.dayOfMonth === 'last'
    ? { ...record, dayOfMonth: 0 }
    : record;

/** Postgres writes a time its own way; the phone compares them as text, so use its way. */
const iso = (time: unknown) => (typeof time === 'string' ? new Date(time).toISOString() : null);

export function toRecord(table: SyncTable, row: Row): Row {
  const { userId: _owner, serverVersion: _version, ...record } = row;
  return {
    ...record,
    createdAt: iso(record.createdAt),
    updatedAt: iso(record.updatedAt),
    deletedAt: iso(record.deletedAt),
    ...(table === 'recurringRules' && record.dayOfMonth === 0 && { dayOfMonth: 'last' }),
  };
}
