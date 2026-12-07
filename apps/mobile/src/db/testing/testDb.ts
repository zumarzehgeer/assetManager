/**
 * A real SQLite database in memory, driven by the same Drizzle driver, migrator and
 * migrations.js the phone uses. Only expo-sqlite itself is replaced, by Node's own SQLite.
 */
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import migrations from '../migrations/migrations';

jest.mock('expo-sqlite', () => ({ addDatabaseChangeListener: () => ({ remove: () => {} }) }));

interface Statement {
  all: (...params: unknown[]) => unknown[];
  setReturnArrays: (on: boolean) => void;
}
export interface RawDb {
  prepare: (sql: string) => Statement;
}

declare const require: (name: string) => unknown;
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => RawDb };

export { migrations };

/** The few expo-sqlite calls Drizzle makes. */
function asExpoClient(raw: RawDb) {
  const execute = (sql: string, params: unknown[], asArrays: boolean) => {
    const statement = raw.prepare(sql);
    statement.setReturnArrays(asArrays);
    const rows = statement.all(...params);
    return { changes: 0, lastInsertRowId: 0, getAllSync: () => rows, getFirstSync: () => rows[0] };
  };
  return {
    prepareSync: (sql: string) => ({
      executeSync: (params: unknown[]) => execute(sql, params, false),
      executeForRawResultSync: (params: unknown[]) => execute(sql, params, true),
    }),
  };
}

/** A database with no tables yet. */
export function openEmptyDb() {
  const raw = new DatabaseSync(':memory:');
  const db = drizzle(asExpoClient(raw) as unknown as Parameters<typeof drizzle>[0]);
  return { db, raw };
}

export async function openTestDb() {
  const opened = openEmptyDb();
  await migrate(opened.db, migrations);
  return opened;
}
