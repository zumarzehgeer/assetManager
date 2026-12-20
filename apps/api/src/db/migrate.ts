/** Brings the database in DATABASE_URL up to date. */
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

import { loadConfig } from '../config';
import { MIGRATIONS } from './client';

const pool = new Pool({ connectionString: loadConfig(process.env).DATABASE_URL });
try {
  await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS });
  console.log('Database is up to date.');
} finally {
  await pool.end();
}
