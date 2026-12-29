/**
 * A phone for the tests: the app's own database code, sync engine and API client, over Node's
 * SQLite, talking to a real server in this process. Nothing of the app's sync is imitated.
 */
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { sessionSchema } from '@asset-manager/contracts';
import { drizzle } from 'drizzle-orm/sqlite-proxy';

import { uuidv7 } from '../../../mobile/src/db/ids';
import { seedCategories } from '../../../mobile/src/db/seed';
import { createSyncEngine } from '../../../mobile/src/db/sync';
import { createWrites } from '../../../mobile/src/db/writes';
import { createApiClient, type SavedSession } from '../../../mobile/src/lib/api';
import type { buildApp } from '../../src/app';

type App = Awaited<ReturnType<typeof buildApp>>;

const MIGRATIONS = new URL('../../../mobile/src/db/migrations/', import.meta.url);
export const PASSWORD = 'correct horse';

function openDb() {
  const raw = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    raw.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }
  const db = drizzle(async (query, params, method) => {
    const statement = raw.prepare(query);
    statement.setReturnArrays(true);
    const rows = statement.all(...(params as (string | number | null)[])) as unknown[];
    return { rows: (method === 'get' ? rows[0] : rows) as unknown[] };
  });
  return { raw, db };
}

/** Every write on any phone is a moment later than the one before. */
let last = 0;
const now = () => new Date((last = Math.max(Date.now(), last + 1)));

export async function newPhone(app: App) {
  const { raw, db } = openDb();
  await seedCategories(db);
  let stored: SavedSession | null = null;
  const link = {
    online: true,
    /** The server it reaches; another one stands for a restored database. */
    app,
    /** Runs when a request has reached the server, before the phone hears back. */
    onAnswer: undefined as ((path: string) => Promise<void>) | undefined,
  };

  const send = async (input: string | URL | Request, init?: RequestInit) => {
    if (!link.online) throw new TypeError('Network request failed');
    const path = new URL(String(input)).pathname + new URL(String(input)).search;
    const response = await link.app.inject({
      method: init?.method as 'GET' | 'POST' | 'DELETE',
      url: path,
      headers: init?.headers as Record<string, string>,
      payload: init?.body as string | undefined,
    });
    await link.onAnswer?.(path);
    return new Response(response.statusCode === 204 ? null : response.body, {
      status: response.statusCode,
    });
  };

  const api = createApiClient({
    baseUrl: 'http://server/v1',
    fetch: send,
    tokens: {
      read: async () => stored,
      write: async (session) => {
        stored = session;
      },
    },
  });
  const engine = createSyncEngine(db, api);
  const writes = createWrites(db, { now, newId: () => uuidv7(Date.now(), randomBytes(10)) });

  return {
    raw,
    db,
    api,
    engine,
    writes,
    link,
    sync: () => engine.sync(),
    async signIn(email: string, wipeOthers = false) {
      const response = await send('http://server/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password: PASSWORD }),
      });
      const session = sessionSchema.parse(await response.json());
      const attached = await engine.attach(session.user.id, wipeOthers);
      // Whether or not a wipe is still to be agreed to, this is who is signed in now.
      await api.setSession(session);
      return attached;
    },
    /** Rows of a table as stored, for comparing phones. */
    rows: (table: string, where = 'deleted_at is null') =>
      raw.prepare(`select * from ${table} where ${where} order by id`).all() as Record<
        string,
        unknown
      >[],
  };
}

export type Phone = Awaited<ReturnType<typeof newPhone>>;
