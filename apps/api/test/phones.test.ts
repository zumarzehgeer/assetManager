/** Two or more phones syncing through the server (the plan's Phase 6 cases). */
import { readFile } from 'node:fs/promises';

import { eq, getTableName, sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { generateDueEntries } from '../../mobile/src/db/generate';
import { OTHER_EXPENSE_CATEGORY_ID } from '../../mobile/src/db/seed';
import { stuckCount, unsyncedCount } from '../../mobile/src/db/sync';
import type { NewValues } from '../../mobile/src/db/writes';
import { buildApp } from '../src/app';
import { hashPassword } from '../src/auth/secrets';
import { loadConfig } from '../src/config';
import * as schema from '../src/db/schema';
import { purgeTombstones } from '../src/sync/purge';
import { openTestDb } from './db';
import { newPhone, PASSWORD, type Phone } from './phone/phone';

const config = loadConfig({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://u:p@localhost/x',
  JWT_SECRET: 'a-test-secret-of-at-least-32-characters',
});
const DAY = 24 * 60 * 60 * 1000;

let database: Awaited<ReturnType<typeof openTestDb>>;
let app: Awaited<ReturnType<typeof buildApp>>;
let passwordHash: string;
beforeAll(async () => {
  database = await openTestDb();
  app = await buildApp({ config, db: database.db, logger: false });
  passwordHash = await hashPassword(PASSWORD);
});
afterAll(() => database.close());
afterEach(() => vi.useRealTimers());

let people = 0;
async function account() {
  const email = `phone${++people}@example.com`;
  await database.db
    .insert(schema.users)
    .values({ email, passwordHash, name: 'x', emailVerifiedAt: new Date().toISOString() });
  return email;
}
/** A phone signed in to the account, already synced. */
async function phoneOf(email: string) {
  const phone = await newPhone(app);
  await phone.signIn(email);
  await phone.sync();
  return phone;
}
const twoPhones = async () => {
  const email = await account();
  return { email, a: await phoneOf(email), b: await phoneOf(email) };
};

const spend = (over: Partial<NewValues<'entries'>> = {}): NewValues<'entries'> => ({
  kind: 'expense',
  amountPaise: 100,
  date: '2026-01-02',
  status: 'confirmed',
  categoryId: OTHER_EXPENSE_CATEGORY_ID,
  assetId: null,
  liabilityId: null,
  recurringRuleId: null,
  note: null,
  ...over,
});
const category = (name: string): NewValues<'categories'> => ({
  name,
  kind: 'expense',
  isEssential: false,
  monthlyBudgetPaise: null,
  icon: 'house',
  colour: 'blue',
  sortOrder: 20,
  archived: false,
});
const rent: NewValues<'recurringRules'> = {
  kind: 'expense',
  amountPaise: 500,
  categoryId: OTHER_EXPENSE_CATEGORY_ID,
  assetId: null,
  liabilityId: null,
  note: null,
  frequency: 'monthly',
  dayOfMonth: 'last',
  startDate: '2026-01-01',
  isReliable: true,
  isActive: true,
};

const TABLES = ['categories', 'assets', 'liabilities', 'recurring_rules', 'entries'];
/** What a person would see; `user_id` and `dirty` are each phone's own notes. */
const contents = (phone: Phone) =>
  TABLES.map((table) => phone.rows(table).map(({ user_id: _u, dirty: _d, ...row }) => row));
const amounts = (phone: Phone) =>
  phone
    .rows('entries')
    .map((row) => Number(row.amount_paise))
    .sort((a, b) => a - b);
const failsWith = (work: Promise<unknown>, code: string) =>
  expect(work).rejects.toMatchObject({ code });

describe('two phones', () => {
  it('end up showing the same thing', async () => {
    const { a, b } = await twoPhones();
    const food = await a.writes.create('categories', category('Pets'));
    await a.writes.create('entries', spend({ categoryId: food }));
    await a.writes.create('recurringRules', rent);
    await b.writes.create('entries', spend({ amountPaise: 200 }));
    await a.sync();
    await b.sync();
    await a.sync();
    expect(contents(a)).toEqual(contents(b));
    expect(amounts(a)).toHaveLength(2);
    expect(a.rows('entries', 'dirty = 1')).toEqual([]);
  });

  it('keep the later of two edits made offline, and of a delete and an edit', async () => {
    const { a, b } = await twoPhones();
    const first = await a.writes.create('entries', spend());
    const second = await a.writes.create('entries', spend({ amountPaise: 2 }));
    await a.sync();
    await b.sync();

    await a.writes.update('entries', first, { amountPaise: 111 });
    await b.writes.update('entries', first, { amountPaise: 222 });
    await a.writes.update('entries', second, { amountPaise: 333 });
    await b.writes.remove('entries', second);
    // The one that edited first syncs last.
    await b.sync();
    await a.sync();
    await b.sync();
    expect(amounts(a)).toEqual([222]);
    expect(contents(a)).toEqual(contents(b));
  });

  it('keeps a row edited while it was being sent, and sends it next time', async () => {
    const { a, b } = await twoPhones();
    const id = await a.writes.create('entries', spend());
    a.link.onAnswer = async (path) => {
      if (!path.endsWith('/sync/push')) return;
      a.link.onAnswer = undefined;
      await a.writes.update('entries', id, { amountPaise: 999 });
    };
    await a.sync();
    expect(a.rows('entries', 'dirty = 1')).toHaveLength(1);
    expect(amounts(a)).toEqual([999]);
    await a.sync();
    await b.sync();
    expect(amounts(b)).toEqual([999]);
  });

  it('sets a refused row aside until it is edited, and retries what depended on it', async () => {
    const { a, b } = await twoPhones();
    const pets = await a.writes.create('categories', category('Pets'));
    await a.writes.create('entries', spend({ categoryId: pets }));
    // The app wouldn't write this; an older version of it might have.
    a.raw.exec(`update categories set name = '' where id = '${pets}'`);

    let pushes = 0;
    a.link.onAnswer = async (path) => {
      if (path.endsWith('/sync/push')) pushes += 1;
    };
    await a.sync();
    expect(await stuckCount(a.db)).toBe(2);
    await a.sync();
    // The entry went again; the refused category did not.
    expect(pushes).toBe(2);
    expect(await stuckCount(a.db)).toBe(2);

    await a.writes.update('categories', pets, { name: 'Pets' });
    await a.sync();
    await b.sync();
    expect(await stuckCount(a.db)).toBe(0);
    expect(amounts(b)).toEqual([100]);
  });

  it('carries ten thousand entries across, long notes and all', async () => {
    const { a, b } = await twoPhones();
    const add = a.raw.prepare(
      `insert into entries (id, created_at, updated_at, kind, amount_paise, date, status, category_id, note)
       values (?, ?, ?, 'expense', 1, '2026-01-02', 'confirmed', '${OTHER_EXPENSE_CATEGORY_ID}', ?)`,
    );
    const at = new Date().toISOString();
    for (let i = 0; i < 10_000; i++) {
      const id = `00000000-0000-4000-9000-${String(i).padStart(12, '0')}`;
      // Three bytes a character: 500 rows of these would be over the server's limit.
      add.run(id, at, at, i < 700 ? 'अ'.repeat(500) : null);
    }
    await a.sync();
    await b.sync();
    expect(a.rows('entries', 'dirty = 1')).toEqual([]);
    expect(b.rows('entries')).toHaveLength(10_000);
  }, 300_000);

  it('starts again after missing a purged delete, keeping what it had not sent', async () => {
    const { a, b } = await twoPhones();
    const id = await a.writes.create('entries', spend());
    await a.sync();
    await b.sync();
    await a.writes.remove('entries', id);
    await a.sync();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 200 * DAY);
    await purgeTombstones(database.db, (error) => {
      throw error;
    });
    vi.useRealTimers();

    await b.writes.create('entries', spend({ amountPaise: 7 }));
    b.link.online = false;
    await failsWith(b.sync(), 'offline');
    b.link.online = true;
    await b.sync();
    expect(amounts(b)).toEqual([7]);
    await a.sync();
    expect(contents(a)).toEqual(contents(b));
  });

  it('does not let a new phone undo a renamed category (F39)', async () => {
    const email = await account();
    const a = await phoneOf(email);
    await a.writes.update('categories', OTHER_EXPENSE_CATEGORY_ID, { name: 'Odds and ends' });
    await a.sync();
    const b = await phoneOf(email);
    await a.sync();
    for (const phone of [a, b]) {
      const row = phone.rows('categories', `id = '${OTHER_EXPENSE_CATEGORY_ID}'`)[0];
      expect(row).toMatchObject({ name: 'Odds and ends' });
    }
  });

  it('keep a skip, and leave the repeating rule alone (F9, F45)', async () => {
    const { a, b } = await twoPhones();
    await a.writes.create('recurringRules', rent);
    await a.sync();
    await b.sync();
    const [rule] = a.rows('recurring_rules');
    const day = { today: '2026-01-31', now: new Date() };
    await generateDueEntries(a.db, day);
    const due = a.rows('entries')[0] as { id: string };
    await a.writes.update('entries', due.id, { status: 'skipped' });
    await a.sync();
    // The other phone, not having heard of the skip, makes the same entry.
    await generateDueEntries(b.db, day);
    await b.sync();
    await a.sync();
    for (const phone of [a, b]) {
      expect(phone.rows('entries')).toMatchObject([{ id: due.id, status: 'skipped' }]);
    }
    expect(a.rows('recurring_rules')[0]?.updated_at).toBe(rule?.updated_at);
  });
});

describe('signing in and out', () => {
  it('uploads what was there before the first sign-in', async () => {
    const email = await account();
    const a = await newPhone(app);
    await a.writes.create('entries', spend());
    await a.signIn(email);
    await a.sync();
    expect(amounts(await phoneOf(email))).toEqual([100]);
  });

  it('counts what a wipe would lose (F27)', async () => {
    const { a } = await twoPhones();
    expect(await unsyncedCount(a.db)).toBe(0);
    a.link.online = false;
    await a.writes.create('entries', spend());
    await failsWith(a.sync(), 'offline');
    expect(await unsyncedCount(a.db)).toBe(1);
  });

  it('wipes to a clean phone that can fill up again', async () => {
    const { email, a } = await twoPhones();
    await a.writes.create('entries', spend());
    await a.sync();
    await a.engine.signOut({ keep: false });
    expect(a.rows('entries', '1 = 1')).toEqual([]);
    expect(a.rows('categories')).toHaveLength(17);
    await a.signIn(email);
    await a.sync();
    expect(amounts(a)).toEqual([100]);
  });

  it('never carries one account’s kept data into another (F33)', async () => {
    const first = await account();
    const second = await account();
    const a = await phoneOf(first);
    await a.writes.create('entries', spend({ amountPaise: 1 }));
    await a.sync();
    await a.writes.create('entries', spend({ amountPaise: 2 }));
    await a.engine.signOut({ keep: true });
    await a.writes.create('entries', spend({ amountPaise: 3 }));

    // Only the unsent one of the old account's would be lost.
    expect(await a.signIn(second)).toEqual({ needsWipe: true, unsynced: 1 });
    expect(amounts(a)).toEqual([1, 2, 3]);
    await a.signIn(second, true);
    await a.sync();
    // Only what was added while signed out, which was nobody's.
    expect(amounts(a)).toEqual([3]);
    expect(amounts(await phoneOf(second))).toEqual([3]);
    expect(amounts(await phoneOf(first))).toEqual([1]);
  });

  it('can move kept data to a new account once the old one is deleted (F34)', async () => {
    const { a, b } = await twoPhones();
    await a.writes.create('entries', spend());
    await a.sync();
    await b.sync();
    const [{ user_id: id }] = a.rows('entries') as [{ user_id: string }];
    await database.db.delete(schema.users).where(eq(schema.users.id, id));

    await failsWith(b.sync(), 'account_deleted');
    await b.engine.signOut({ keep: true, accountGone: true });
    const fresh = await account();
    expect(await b.signIn(fresh)).toEqual({ needsWipe: false });
    await b.sync();
    expect(amounts(await phoneOf(fresh))).toEqual([100]);
  });

  it('renews an expired login unnoticed, and keeps data when it cannot (F46)', async () => {
    const { a } = await twoPhones();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + DAY);
    await a.writes.create('entries', spend());
    await a.sync();
    expect(a.rows('entries', 'dirty = 1')).toEqual([]);

    vi.setSystemTime(Date.now() + 31 * DAY);
    await a.writes.create('entries', spend());
    await failsWith(a.sync(), 'session_expired');
    expect(amounts(a)).toHaveLength(2);
  });
});

describe('signing in, out and syncing again, after trouble', () => {
  it('never uploads one account’s unsent entry to the next one', async () => {
    const first = await account();
    const second = await account();
    const a = await phoneOf(first);
    await a.writes.create('entries', spend({ amountPaise: 41 }));
    expect(await a.signIn(second)).toEqual({ needsWipe: true, unsynced: 1 });
    await a.signIn(second, true);
    await a.sync();
    expect(amounts(await phoneOf(second))).toEqual([]);
  });

  it('gets everything back after a wipe that was cut short', async () => {
    const { email, a } = await twoPhones();
    await a.writes.create('entries', spend());
    await a.sync();
    a.raw.exec(
      `create trigger killed before delete on settings when old.key = 'sync_cursor'
       begin select raise(abort, 'app killed'); end`,
    );
    await expect(a.engine.signOut({ keep: false })).rejects.toThrow();
    a.raw.exec('drop trigger killed');
    await a.signIn(email);
    await a.sync();
    expect(amounts(a)).toEqual([100]);
  });

  it('goes on saying the account was deleted until the person has answered', async () => {
    const { a, b } = await twoPhones();
    await a.writes.create('entries', spend());
    await a.sync();
    const [{ user_id: id }] = a.rows('entries') as [{ user_id: string }];
    await database.db.delete(schema.users).where(eq(schema.users.id, id));
    await failsWith(b.sync(), 'account_deleted');
    await failsWith(b.sync(), 'account_deleted');
  });

  it('leaves behind, and counts, what hung on the old account’s own category', async () => {
    const first = await account();
    const second = await account();
    const a = await phoneOf(first);
    const own = await a.writes.create('categories', category('Pets'));
    await a.sync();
    await a.engine.signOut({ keep: true });
    await a.writes.create('entries', spend({ categoryId: own }));
    await a.writes.create('entries', spend({ amountPaise: 3 }));
    expect(await a.signIn(second)).toEqual({ needsWipe: true, unsynced: 1 });
    await a.signIn(second, true);
    await a.sync();
    expect(amounts(a)).toEqual([3]);
    expect(a.rows('entries', 'dirty = 1')).toEqual([]);
  });

  it('gives rows added while signed out to nobody, even after a sign-in is given up', async () => {
    const first = await account();
    const second = await account();
    const a = await phoneOf(first);
    await a.engine.signOut({ keep: true });
    await a.writes.create('entries', spend({ amountPaise: 3 }));
    expect(await a.signIn(second)).toMatchObject({ needsWipe: true });
    await a.engine.signOut({ keep: true });
    await a.signIn(second, true);
    await a.sync();
    expect(amounts(await phoneOf(second))).toEqual([3]);
    expect(amounts(await phoneOf(first))).toEqual([]);
  });

  it('sends the category an old unsent entry hangs on, though the server purged it', async () => {
    const { email, a, b } = await twoPhones();
    const pets = await a.writes.create('categories', category('Pets'));
    await a.sync();
    await b.sync();
    await a.writes.remove('categories', pets);
    await a.sync();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 200 * DAY);
    await purgeTombstones(database.db, (error) => {
      throw error;
    });
    vi.useRealTimers();
    // This phone still has the category, and has an entry the server has not seen.
    await b.writes.create('entries', spend({ categoryId: pets }));
    await b.sync();
    expect(await stuckCount(b.db)).toBe(0);
    expect(b.rows('entries', 'dirty = 1')).toEqual([]);
    expect(amounts(await phoneOf(email))).toEqual([100]);
  });

  it('forgets a half-finished fresh download when everything is wiped', async () => {
    const { a } = await twoPhones();
    a.raw.prepare("insert into settings (key, value) values ('sync_resync', 'yes')").all();
    await a.engine.signOut({ keep: false });
    expect(a.raw.prepare("select * from settings where key = 'sync_resync'").all()).toEqual([]);
  });
});

describe('the plan’s other cases', () => {
  it('catches up after a week offline, a later edit elsewhere winning', async () => {
    const { a, b } = await twoPhones();
    const id = await a.writes.create('entries', spend());
    await a.sync();
    await b.sync();
    a.link.online = false;
    await a.writes.update('entries', id, { amountPaise: 11 });
    await a.writes.create('entries', spend({ amountPaise: 12 }));
    await failsWith(a.sync(), 'offline');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 7 * DAY);
    await b.writes.update('entries', id, { amountPaise: 22 });
    await b.sync();
    a.link.online = true;
    await a.sync();
    await b.sync();
    expect(amounts(a)).toEqual([12, 22]);
    expect(contents(a)).toEqual(contents(b));
  });

  it('copes with a clock an hour ahead', async () => {
    const { a, b } = await twoPhones();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    await a.writes.create('entries', spend({ amountPaise: 5 }));
    // Only this phone's clock is wrong, not the server's.
    vi.useRealTimers();
    await a.sync();
    await b.sync();
    // What the server hands on is cut back to within minutes of the moment it arrived.
    const [row] = b.rows('entries');
    expect(new Date(String(row?.updated_at)).getTime()).toBeLessThan(Date.now() + 10 * 60_000);
    expect(amounts(b)).toEqual([5]);
  });

  it('survives two phones syncing at the same moment (F12)', async () => {
    const { a, b } = await twoPhones();
    await a.writes.create('entries', spend({ amountPaise: 1 }));
    await b.writes.create('entries', spend({ amountPaise: 2 }));
    await Promise.all([a.sync(), b.sync()]);
    await Promise.all([a.sync(), b.sync()]);
    expect(amounts(a)).toEqual([1, 2]);
    expect(contents(a)).toEqual(contents(b));
  });

  it('takes a child pulled before its parent, and an entry made before its category', async () => {
    const email = await account();
    const a = await phoneOf(email);
    const pets = await a.writes.create('categories', category('Pets'));
    await a.writes.create('entries', spend({ categoryId: pets }));
    await a.sync();
    // The parent is now newer than its child, so a new phone is sent the child first.
    await a.writes.update('categories', pets, { name: 'Pets and vets' });
    await a.sync();
    const b = await phoneOf(email);
    expect(contents(b)).toEqual(contents(a));
  });

  it('sends the rest of a batch of 500 when one row is refused (F41)', async () => {
    const { a, b } = await twoPhones();
    const add = a.raw.prepare(
      `insert into entries (id, created_at, updated_at, kind, amount_paise, date, status, category_id)
       values (?, ?, ?, ?, 1, '2026-01-02', 'confirmed', '${OTHER_EXPENSE_CATEGORY_ID}')`,
    );
    const at = new Date().toISOString();
    for (let i = 0; i < 500; i++) {
      add.run(
        `00000000-0000-4000-9000-${String(i).padStart(12, '0')}`,
        at,
        at,
        i === 250 ? 'bogus' : 'expense',
      );
    }
    await a.sync();
    await b.sync();
    expect(await stuckCount(a.db)).toBe(1);
    expect(b.rows('entries')).toHaveLength(499);
  });
});

describe('a server restored from a backup', () => {
  const PER_PERSON = [
    schema.refreshTokens,
    schema.categories,
    schema.assets,
    schema.liabilities,
    schema.recurringRules,
    schema.entries,
    schema.cashSnapshots,
  ] as unknown as (typeof schema.categories)[];
  const opened: { close: () => Promise<void> }[] = [];
  afterAll(() => Promise.all(opened.map((each) => each.close())));

  /** Copies one person's rows now, as the backup does; `restore` puts them in a new database. */
  async function backup(email: string) {
    const [user] = await database.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    if (!user) throw new Error('No such person');
    const saved: (typeof schema.categories.$inferSelect)[][] = [];
    for (const table of PER_PERSON) {
      saved.push(await database.db.select().from(table).where(eq(table.userId, user.id)));
    }
    const version = Math.max(
      ...saved.flat().map((row) => (row.serverVersion as number | undefined) ?? 0),
    );
    return async function restore() {
      const { db, ...rest } = await openTestDb();
      opened.push(rest);
      await db.insert(schema.users).values(user);
      for (const [i, table] of PER_PERSON.entries()) {
        const rows = saved[i] ?? [];
        if (rows.length > 0) await db.insert(table).values(rows);
      }
      await db.execute(sql`select setval('server_version', ${version})`);
      return { db, app: await buildApp({ config, db, logger: false }) };
    };
  }

  it('gets back from the phones what the backup lacks, edits and deletes too', async () => {
    const { email, a, b } = await twoPhones();
    const edited = await a.writes.create('entries', spend({ amountPaise: 1 }));
    const removed = await a.writes.create('entries', spend({ amountPaise: 2 }));
    await a.sync();
    await b.sync();
    const restore = await backup(email);

    // Synced after the backup, by either phone, and each seen only by the one that made it.
    await a.writes.update('entries', edited, { amountPaise: 11 });
    await a.writes.remove('entries', removed);
    const pets = await a.writes.create('categories', category('Pets'));
    await a.writes.create('entries', spend({ amountPaise: 3, categoryId: pets }));
    await a.sync();
    await b.writes.create('entries', spend({ amountPaise: 4 }));
    await b.sync();
    // And one that never went anywhere.
    await b.writes.create('entries', spend({ amountPaise: 5 }));

    const restored = await restore();
    a.link.app = restored.app;
    b.link.app = restored.app;
    await a.sync();
    await b.sync();
    await a.sync();
    expect(amounts(a)).toEqual([3, 4, 5, 11]);
    expect(contents(a)).toEqual(contents(b));
    const kept = await restored.db.select().from(schema.entries);
    expect(kept.filter((row) => row.deletedAt === null)).toHaveLength(4);
    for (const phone of [a, b]) expect(phone.rows('entries', 'dirty = 1')).toEqual([]);

    // Once is enough: the next sync sends nothing.
    let pushes = 0;
    a.link.onAnswer = async (path) => {
      if (path.endsWith('/sync/push')) pushes += 1;
    };
    await a.sync();
    expect(pushes).toBe(0);
  });

  it('starts over even if the restored server would call the phone too far behind', async () => {
    const { email, a } = await twoPhones();
    const restore = await backup(email);
    await a.writes.create('entries', spend({ amountPaise: 6 }));
    await a.sync();
    const restored = await restore();
    await restored.db.update(schema.users).set({ purgedVersion: 1_000_000 });
    a.link.app = restored.app;
    await a.sync();
    expect(amounts(a)).toEqual([6]);
    expect(await restored.db.select().from(schema.entries)).toHaveLength(1);
  });

  it('finishes starting over if the app is closed half way', async () => {
    const { email, a } = await twoPhones();
    const restore = await backup(email);
    await a.writes.create('entries', spend({ amountPaise: 7 }));
    await a.sync();
    const restored = await restore();
    a.link.app = restored.app;
    a.raw.exec(
      `create trigger killed before delete on settings when old.key = 'sync_database'
       begin select raise(abort, 'app killed'); end`,
    );
    await expect(a.sync()).rejects.toThrow();
    a.raw.exec('drop trigger killed');
    await a.sync();
    expect(await restored.db.select().from(schema.entries)).toHaveLength(1);
  });

  it('sends everything once from a phone that never noted which database it used', async () => {
    const { email, a } = await twoPhones();
    const restore = await backup(email);
    await a.writes.create('entries', spend({ amountPaise: 8 }));
    await a.sync();
    a.raw.exec("delete from settings where key = 'sync_database'");
    const restored = await restore();
    a.link.app = restored.app;
    await a.sync();
    expect(await restored.db.select().from(schema.entries)).toHaveLength(1);
  });

  it('notices the ID being removed by hand, as after a restore made by Neon', async () => {
    const { a } = await twoPhones();
    const noted = () =>
      a.raw.prepare("select value from settings where key = 'sync_database'").get()?.value;
    const before = noted();
    await database.db.delete(schema.databaseIdentity);
    await a.sync();
    expect(noted()).not.toBe(before);
    expect(await database.db.select().from(schema.databaseIdentity)).toHaveLength(1);
  });

  it('has its ID left out of the backup', async () => {
    const workflow = await readFile(
      new URL('../../../.github/workflows/backup.yml', import.meta.url),
      'utf8',
    );
    expect(workflow).toContain(
      `--exclude-table-data=public.${getTableName(schema.databaseIdentity)} `,
    );
  });
});
