/** The server's side of the sync cases in the plan's Phase 6. */
import {
  apiErrorSchema,
  pullResponseSchema,
  pushResponseSchema,
  SYNC_BATCH_SIZE,
  syncSchemas,
  type SyncTable,
} from '@asset-manager/contracts';
import { eq, getTableColumns, is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../src/app';
import { hashPassword, signAccessToken } from '../src/auth/secrets';
import { loadConfig } from '../src/config';
import { first } from '../src/db/client';
import * as schema from '../src/db/schema';
import { purgeTombstones } from '../src/sync/purge';
import { openTestDb } from './db';

const config = loadConfig({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://u:p@localhost/x',
  JWT_SECRET: 'a-test-secret-of-at-least-32-characters',
});
const DAY = 24 * 60 * 60 * 1000;

let database: Awaited<ReturnType<typeof openTestDb>>;
let app: Awaited<ReturnType<typeof buildApp>>;
const reported: unknown[] = [];
beforeAll(async () => {
  database = await openTestDb();
  app = await buildApp({
    config,
    db: database.db,
    logger: false,
    reportError: (error) => reported.push(error),
  });
});
afterAll(() => database.close());

let count = 0;
const uuid = () => `00000000-0000-4000-9000-${String(++count).padStart(12, '0')}`;
/** A time `ago` milliseconds back, written as the phone writes it. */
const at = (ago = 0) => new Date(Date.now() - ago).toISOString();

async function person(verified = true) {
  const user = first(
    await database.db
      .insert(schema.users)
      .values({
        email: `sync${++count}@example.com`,
        passwordHash: 'x',
        name: 'x',
        emailVerifiedAt: verified ? at() : null,
      })
      .returning(),
  );
  const headers = {
    authorization: `Bearer ${await signAccessToken(config.JWT_SECRET, user.id)}`,
  };
  return { id: user.id, headers };
}
type Person = Awaited<ReturnType<typeof person>>;

type Sent = { table: SyncTable; row: { id: string } & Record<string, unknown> };

const stamps = (ago = DAY) => ({ createdAt: at(ago), updatedAt: at(ago), deletedAt: null });
const category = (over: object = {}): Sent => ({
  table: 'categories',
  row: {
    id: uuid(),
    ...stamps(),
    name: 'Rent',
    kind: 'expense',
    isEssential: true,
    monthlyBudgetPaise: null,
    icon: 'house',
    colour: 'blue',
    sortOrder: 0,
    archived: false,
    ...over,
  },
});
const entry = (categoryId: string | null, over: object = {}): Sent => ({
  table: 'entries',
  row: {
    id: uuid(),
    ...stamps(),
    kind: 'expense',
    amountPaise: 100,
    date: '2026-01-02',
    status: 'confirmed',
    categoryId,
    assetId: null,
    liabilityId: null,
    recurringRuleId: null,
    note: null,
    ...over,
  },
});
/** The same row, changed `ago` milliseconds back. */
const edit = ({ table, row }: Sent, over: object, ago = 0): Sent => ({
  table,
  row: { ...row, updatedAt: at(ago), ...over },
});

const push = async (who: Person, rows: Sent[]) => {
  const response = await app.inject({
    method: 'POST',
    url: '/v1/sync/push',
    headers: who.headers,
    payload: { rows },
  });
  expect(response.statusCode).toBe(200);
  return pushResponseSchema.parse(response.json()).results.map((r) => r.status);
};
const pullPage = (who: Person, query: string) =>
  app.inject({ url: `/v1/sync/pull?${query}`, headers: who.headers });
/** Every page since a cursor. */
async function pull(who: Person, since = 0) {
  const rows: Sent[] = [];
  let cursor = since;
  let more = true;
  while (more) {
    const response = await pullPage(who, `since=${cursor}${since === 0 ? '&full=true' : ''}`);
    expect(response.statusCode).toBe(200);
    const page = pullResponseSchema.parse(response.json());
    rows.push(...(page.rows as Sent[]));
    ({ cursor, hasMore: more } = page);
  }
  return { rows, cursor };
}
const code = (response: Awaited<ReturnType<typeof pullPage>>) =>
  apiErrorSchema.parse(response.json()).code;

describe('push and pull', () => {
  it('returns every kind of record as it was sent', async () => {
    const who = await person();
    const rent = category();
    const flat: Sent = {
      table: 'assets',
      row: {
        id: uuid(),
        ...stamps(),
        name: 'Flat',
        type: 'property',
        currentValuePaise: 9_000_000_000,
        purchaseCostPaise: null,
        acquiredOn: '2020-05-01',
        isActive: true,
        note: 'two rooms',
      },
    };
    const loan: Sent = {
      table: 'liabilities',
      row: {
        id: uuid(),
        ...stamps(),
        name: 'Loan',
        monthlyPaymentPaise: 500,
        balancePaise: 1000,
        balanceAsOf: '2026-01-01',
        endsOn: null,
        isActive: true,
      },
    };
    const rule: Sent = {
      table: 'recurringRules',
      row: {
        id: uuid(),
        ...stamps(),
        kind: 'expense',
        amountPaise: 100,
        categoryId: rent.row.id,
        assetId: null,
        liabilityId: null,
        note: null,
        frequency: 'monthly',
        dayOfMonth: 'last',
        startDate: '2026-01-01',
        isReliable: true,
        isActive: true,
      },
    };
    const paid = entry(rent.row.id, { recurringRuleId: rule.row.id });
    const cash: Sent = {
      table: 'cashSnapshots',
      row: { id: uuid(), ...stamps(), date: '2026-01-01', amountPaise: 0, note: null },
    };
    // Children first on purpose: the server puts parents first (F23).
    const sent = [paid, cash, rule, loan, flat, rent];
    expect(await push(who, sent)).toEqual(sent.map(() => 'accepted'));

    const { rows } = await pull(who);
    expect(rows).toHaveLength(sent.length);
    for (const { table, row } of rows) {
      expect(syncSchemas[table].parse(row)).toEqual(sent.find((s) => s.row.id === row.id)?.row);
    }
  });

  it('sends only what changed since the cursor', async () => {
    const who = await person();
    await push(who, [category()]);
    const { cursor } = await pull(who);
    const later = category({ name: 'Food' });
    await push(who, [later]);
    expect((await pull(who, cursor)).rows.map((r) => r.row.id)).toEqual([later.row.id]);
  });

  it('gives each person only their own, even when the IDs are the same', async () => {
    const alice = await person();
    const bob = await person();
    const rent = category();
    await push(alice, [rent]);

    expect((await pull(bob)).rows).toEqual([]);
    // Bob knows the ID: he can neither point at it nor overwrite it.
    expect(await push(bob, [entry(rent.row.id)])).toEqual(['missing_parent']);
    const forged = edit(rent, { name: 'Mine now', userId: alice.id });
    expect(await push(bob, [forged])).toEqual(['accepted']);
    expect((await pull(alice)).rows.map((r) => r.row.name)).toEqual(['Rent']);
  });

  it('lets the newer edit win, and sends it to the phone that lost', async () => {
    const who = await person();
    const rent = category();
    await push(who, [rent]);
    await push(who, [edit(rent, { name: 'Newer' }, 1000)]);
    // This phone has already pulled past the newer copy.
    const { cursor } = await pull(who);
    expect(await push(who, [edit(rent, { name: 'Older' }, 5000)])).toEqual(['rejected']);
    expect((await pull(who, cursor)).rows.map((r) => r.row.name)).toEqual(['Newer']);
  });

  it('settles a delete against an edit by which came later', async () => {
    const who = await person();
    const rent = category();
    await push(who, [rent]);
    await push(who, [edit(rent, { deletedAt: at(2000) }, 2000)]);
    expect(await push(who, [edit(rent, { name: 'Too late' }, 3000)])).toEqual(['rejected']);
    expect(await push(who, [edit(rent, { name: 'Back again' }, 1000)])).toEqual(['accepted']);
    expect(first((await pull(who)).rows).row).toMatchObject({
      name: 'Back again',
      deletedAt: null,
    });
  });

  it('keeps a skip when another phone makes the same repeating entry again', async () => {
    const who = await person();
    const rent = category();
    // What a phone generates carries the due date as its time (F9).
    const due = entry(rent.row.id, { status: 'pending', updatedAt: '2026-01-02T00:00:00.000Z' });
    await push(who, [rent, due]);
    await push(who, [edit(due, { status: 'skipped' })]);
    expect(await push(who, [due])).toEqual(['rejected']);
    const { rows } = await pull(who);
    expect(rows.find((r) => r.row.id === due.row.id)?.row.status).toBe('skipped');
  });

  it('cuts back a time from a clock that runs ahead', async () => {
    const who = await person();
    const rent = category({ updatedAt: at(-60 * 60 * 1000) });
    await push(who, [rent]);
    const stored = first((await pull(who)).rows).row.updatedAt as string;
    expect(Date.parse(stored)).toBeLessThanOrEqual(Date.now());
    // So a phone with the right time can still change it.
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(await push(who, [edit(rent, { name: 'Changed' })])).toEqual(['accepted']);
  });

  it('refuses only the bad rows in a full batch', async () => {
    const who = await person();
    const rent = category();
    const rows = [rent, ...Array.from({ length: SYNC_BATCH_SIZE - 1 }, () => entry(rent.row.id))];
    rows[10] = entry(rent.row.id, { amountPaise: -1 });
    rows[20] = entry(uuid());
    // Passes the app's checks and not the database's: too large for its column.
    rows[30] = category({ sortOrder: 3_000_000_000 });
    reported.length = 0;
    const statuses = await push(who, rows);
    // One report for the push, which says how many and nothing of what was in them.
    expect(reported.map(String)).toEqual([
      expect.stringMatching(/^Error: Sync rows refused \(.*entries missing_parent: 1.*\)$/),
    ]);
    expect([10, 20, 30].map((i) => statuses[i])).toEqual(['invalid', 'missing_parent', 'invalid']);
    expect(statuses.filter((s) => s === 'accepted')).toHaveLength(SYNC_BATCH_SIZE - 3);
    expect((await pull(who)).rows).toHaveLength(SYNC_BATCH_SIZE - 3);
  });

  it('says to send a child again once its refused parent is fixed', async () => {
    const who = await person();
    const rent = category({ name: 'x'.repeat(81) });
    const paid = entry(rent.row.id);
    expect(await push(who, [rent, paid])).toEqual(['invalid', 'missing_parent']);
    expect(await push(who, [edit(rent, { name: 'Rent' }), paid])).toEqual(['accepted', 'accepted']);
  });

  it('takes two pushes made at once', async () => {
    const who = await person();
    const rent = category();
    await push(who, [rent]);
    const some = () => Array.from({ length: 50 }, () => entry(rent.row.id));
    const [a, b] = await Promise.all([push(who, some()), push(who, some())]);
    expect([...a, ...b].every((status) => status === 'accepted')).toBe(true);
    expect((await pull(who)).rows).toHaveLength(101);
  });

  it('misses nothing when it pulls while another phone is pushing', async () => {
    const who = await person();
    const rent = category();
    await push(who, [rent]);
    const seen = new Set<string>();
    let cursor = 0;
    let pushing = true;
    const writer = (async () => {
      for (let i = 0; i < 15; i++) {
        await push(who, [entry(rent.row.id), category(), entry(rent.row.id)]);
      }
      pushing = false;
    })();
    const read = async () => {
      const next = await pull(who, cursor);
      for (const { row } of next.rows) seen.add(row.id);
      cursor = next.cursor;
    };
    while (pushing) await read();
    await writer;
    await read();
    expect(seen.size).toBe(1 + 15 * 3);
  });

  it('pages through ten thousand rows without losing or repeating one', async () => {
    const who = await person();
    const rent = category();
    await push(who, [rent]);
    for (let batch = 0; batch < 20; batch++) {
      await push(
        who,
        Array.from({ length: SYNC_BATCH_SIZE }, () => entry(rent.row.id)),
      );
    }
    const page = pullResponseSchema.parse((await pullPage(who, 'since=0')).json());
    expect([page.rows.length, page.hasMore]).toEqual([SYNC_BATCH_SIZE, true]);
    const ids = (await pull(who)).rows.map((r) => r.row.id);
    expect([ids.length, new Set(ids).size]).toEqual([10_001, 10_001]);
  }, 180_000);

  it('waits for a confirmed email, and says when the account is gone', async () => {
    const unconfirmed = await person(false);
    const refused = await pullPage(unconfirmed, 'since=0');
    expect([refused.statusCode, code(refused)]).toEqual([403, 'email_not_verified']);

    const gone = await person();
    await database.db.delete(schema.users).where(eq(schema.users.id, gone.id));
    expect(code(await pullPage(gone, 'since=0'))).toBe('account_deleted');
  });
});

describe('purging old deletes', () => {
  it('sends a phone that missed one back to the start', async () => {
    const who = await person();
    const rent = category();
    const gone = entry(rent.row.id);
    await push(who, [rent, gone]);
    const { cursor: behind } = await pull(who);
    await push(who, [edit(gone, { deletedAt: at(200 * DAY) })]);
    const { cursor: upToDate } = await pull(who);
    await purgeTombstones(database.db, (error) => {
      throw error;
    });

    const refused = await pullPage(who, `since=${behind}`);
    expect([refused.statusCode, code(refused)]).toEqual([409, 'resync_required']);
    expect((await pullPage(who, `since=${upToDate}`)).statusCode).toBe(200);
    const fresh = await pull(who);
    expect(fresh.rows.map((r) => r.row.id)).toEqual([rent.row.id]);
    // The download ends past the purge, so the next sync isn't sent back again.
    expect((await pullPage(who, `since=${fresh.cursor}`)).statusCode).toBe(200);
    // Paging through the download again isn't refused half way.
    expect((await pullPage(who, `since=${behind}&full=true`)).statusCode).toBe(200);
  });

  it('carries on past a person whose purge fails', async () => {
    const people = [await person(), await person()];
    const gone: string[] = [];
    for (const who of people) {
      const row = category({ deletedAt: at(200 * DAY) });
      await push(who, [row]);
      gone.push(row.row.id);
    }
    let failures = 1;
    const db = {
      execute: database.db.execute.bind(database.db),
      transaction: ((work, options) =>
        failures-- > 0
          ? Promise.reject(new Error('lost the connection'))
          : database.db.transaction(work, options)) as typeof database.db.transaction,
    } as unknown as typeof database.db;
    const errors: unknown[] = [];
    await purgeTombstones(db, (error) => errors.push(error));
    const left = [];
    for (const who of people) left.push(...(await pull(who)).rows.map((r) => r.row.id));
    expect(errors).toHaveLength(1);
    expect(left.filter((id) => gone.includes(id))).toHaveLength(1);
  });

  it('keeps recent deletes, and old ones something still points at', async () => {
    const who = await person();
    const old = { deletedAt: at(200 * DAY) };
    const used = category(old);
    const recent = category({ deletedAt: at(DAY) });
    const unused = category(old);
    await push(who, [used, recent, unused, entry(used.row.id)]);
    await purgeTombstones(database.db, (error) => {
      throw error;
    });
    const left = (await pull(who)).rows.map((r) => r.row.id);
    expect(left).toContain(used.row.id);
    expect(left).toContain(recent.row.id);
    expect(left).not.toContain(unused.row.id);
  });
});

describe('deleting an account', () => {
  it('leaves nothing of theirs in any table, and none of anyone else’s gone', async () => {
    const password = 'a long enough password';
    const email = `gone${++count}@example.com`;
    const gone = first(
      await database.db
        .insert(schema.users)
        .values({
          email,
          passwordHash: await hashPassword(password),
          name: 'x',
          emailVerifiedAt: at(),
        })
        .returning(),
    );
    const login = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email, password },
    });
    expect(login.statusCode).toBe(200);
    const who = {
      id: gone.id,
      headers: { authorization: `Bearer ${(login.json() as { accessToken: string }).accessToken}` },
    };
    const kept = await person();

    const rent = category();
    const flat: Sent = {
      table: 'assets',
      row: {
        id: uuid(),
        ...stamps(),
        name: 'Flat',
        type: 'property',
        currentValuePaise: 100,
        purchaseCostPaise: null,
        acquiredOn: null,
        isActive: true,
        note: null,
      },
    };
    const loan: Sent = {
      table: 'liabilities',
      row: {
        id: uuid(),
        ...stamps(),
        name: 'Loan',
        monthlyPaymentPaise: 500,
        balancePaise: 1000,
        balanceAsOf: '2026-01-01',
        endsOn: null,
        isActive: true,
      },
    };
    const rule: Sent = {
      table: 'recurringRules',
      row: {
        id: uuid(),
        ...stamps(),
        kind: 'expense',
        amountPaise: 100,
        categoryId: rent.row.id,
        assetId: null,
        liabilityId: null,
        note: null,
        frequency: 'monthly',
        dayOfMonth: 'last',
        startDate: '2026-01-01',
        isReliable: true,
        isActive: true,
      },
    };
    const cash: Sent = {
      table: 'cashSnapshots',
      row: { id: uuid(), ...stamps(), date: '2026-01-01', amountPaise: 0, note: null },
    };
    const sent = [entry(rent.row.id), cash, rule, loan, flat, rent];
    expect(await push(who, sent)).toEqual(sent.map(() => 'accepted'));
    await push(kept, [category()]);

    const removed = await app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers: who.headers,
      payload: { password },
    });
    expect(removed.statusCode).toBe(204);

    const owned = Object.values(schema).filter(
      (table): table is typeof schema.entries =>
        is(table, PgTable) && 'userId' in getTableColumns(table),
    );
    // Every table that holds anything of a person's, so a new one can't be forgotten.
    expect(owned.length).toBeGreaterThanOrEqual(8);
    for (const table of owned) {
      expect(await database.db.select().from(table).where(eq(table.userId, gone.id))).toEqual([]);
    }
    expect(
      await database.db.select().from(schema.users).where(eq(schema.users.id, gone.id)),
    ).toEqual([]);
    expect((await pull(kept)).rows).toHaveLength(1);
  });
});
