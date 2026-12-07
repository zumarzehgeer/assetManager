import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

/** Any SQLite connection: expo-sqlite on the phone, Node's built-in SQLite in tests. */
export type Db = BaseSQLiteDatabase<'sync' | 'async', unknown, Record<string, never>>;
