/**
 * A migrated, empty database for one test file. With TEST_DATABASE_URL set (as in CI) it is a
 * real Postgres; otherwise an embedded one (PGlite), so tests run without Docker.
 */
import { randomUUID } from 'node:crypto';

import { PGlite } from '@electric-sql/pglite';
import { drizzle as nodeDrizzle } from 'drizzle-orm/node-postgres';
import { migrate as nodeMigrate } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as liteDrizzle } from 'drizzle-orm/pglite';
import { migrate as liteMigrate } from 'drizzle-orm/pglite/migrator';
import { Client, Pool } from 'pg';

import { MIGRATIONS, type Db } from '../src/db/client';
import * as schema from '../src/db/schema';

export async function openTestDb(): Promise<{ db: Db; close: () => Promise<void> }> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    const lite = new PGlite();
    const db = liteDrizzle(lite, { schema });
    await liteMigrate(db, { migrationsFolder: MIGRATIONS });
    return { db, close: () => lite.close() };
  }

  const name = `test_${randomUUID().replaceAll('-', '')}`;
  const admin = async (statement: string) => {
    const client = new Client({ connectionString: url });
    await client.connect();
    await client.query(statement);
    await client.end();
  };
  await admin(`create database ${name}`);
  const own = new URL(url);
  own.pathname = `/${name}`;
  const pool = new Pool({ connectionString: own.href });
  const db = nodeDrizzle(pool, { schema });
  await nodeMigrate(db, { migrationsFolder: MIGRATIONS });
  return {
    db,
    close: async () => {
      await pool.end();
      await admin(`drop database ${name}`);
    },
  };
}
