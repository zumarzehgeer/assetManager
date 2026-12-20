import { fileURLToPath } from 'node:url';

import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { Pool } from 'pg';

import * as schema from './schema';

/** Any Postgres behind Drizzle: the server's pool, or the embedded one some tests use. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const MIGRATIONS = fileURLToPath(new URL('./migrations', import.meta.url));

export function openDb(url: string, onError: (error: Error) => void) {
  const pool = new Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5_000 });
  // An idle connection that drops is reported, instead of taking the server down.
  pool.on('error', onError);
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
}

/** The row a query must have returned, such as the one just inserted. */
export function first<T>(rows: T[]): T {
  const [row] = rows;
  if (row === undefined) throw new Error('Expected a row');
  return row;
}

export const ping = (db: Db) => db.execute(sql`select 1`);
