/**
 * The sync engine on the driver the phone uses. How phones and the server agree is tested in
 * apps/api/test/phones.test.ts, against the real server.
 */
import { ASSET_PURCHASES_CATEGORY_ID } from '@asset-manager/core';

import { seedCategories, STARTING_CATEGORIES } from './seed';
import { LAST_SYNCED, readSetting } from './settings';
import { createSyncEngine, type SyncApi } from './sync';
import { openTestDb } from './testing/testDb';
import { createWrites } from './writes';

const rent = {
  ...(STARTING_CATEGORIES[0] as (typeof STARTING_CATEGORIES)[number]),
  name: 'Flat rent',
};

it('keeps a newer local edit over what it pulls, and takes the rest', async () => {
  const { db, raw } = await openTestDb();
  await seedCategories(db);
  const at = '2026-01-01T00:00:00.000Z';
  const pulled = [
    { ...rent, updatedAt: at },
    { ...(STARTING_CATEGORIES[1] as typeof rent), name: 'Food', updatedAt: at },
  ];
  const api: SyncApi = {
    userId: async () => 'someone',
    // The phone's edit is still waiting to be sent.
    push: async (rows) => rows.map((r) => ({ table: r.table, id: '', status: 'missing_parent' })),
    pull: async () => ({
      rows: pulled.map((row) => ({ table: 'categories', row })),
      cursor: 2,
      hasMore: false,
    }),
  };
  const engine = createSyncEngine(db, api);
  await engine.attach('someone');
  raw
    .prepare(`update categories set name = 'Mine', updated_at = ? where id = ?`)
    .all('2026-02-01T00:00:00.000Z', rent.id);
  await engine.sync();

  const names = raw
    .prepare(`select name from categories where id in (?, ?, ?) order by sort_order`)
    .all(rent.id, STARTING_CATEGORIES[1]?.id, ASSET_PURCHASES_CATEGORY_ID) as { name: string }[];
  expect(names.map((row) => row.name)).toEqual(['Mine', 'Food', 'Asset purchases']);
});

/** A server with nothing to say, which counts what it is asked. */
function quietServer(over: Partial<SyncApi> = {}) {
  const asked: number[] = [];
  const api: SyncApi = {
    userId: async () => 'someone',
    push: async (rows) => rows.map((r) => ({ table: r.table, id: '', status: 'accepted' })),
    pull: async (since) => {
      asked.push(since);
      return { rows: [], cursor: 9, hasMore: false };
    },
    ...over,
  };
  return { api, asked };
}

it('asks again for a row it cannot read, until an updated app can', async () => {
  const { db } = await openTestDb();
  const { api, asked } = quietServer({
    pull: async (since) => {
      asked.push(since);
      // From a newer app: a kind of category this one has never heard of.
      const row = { ...rent, updatedAt: '2026-01-01T00:00:00.000Z', kind: 'transfer' };
      return { rows: [{ table: 'categories', row }], cursor: 9, hasMore: false };
    },
  });
  const engine = createSyncEngine(db, api);
  await engine.attach('someone');
  await engine.sync();
  await engine.sync();
  expect(asked).toEqual([0, 0]);
});

it('runs a sync asked for after signing in, even with one already waiting', async () => {
  const { db } = await openTestDb();
  const { api, asked } = quietServer();
  const engine = createSyncEngine(db, api);
  const before = engine.sync();
  const signIn = engine.attach('someone');
  await Promise.all([before, signIn, engine.sync()]);
  expect(asked).toEqual([0]);
});

it('does nothing while a different account is signed in', async () => {
  const { db } = await openTestDb();
  const { api, asked } = quietServer({ userId: async () => 'somebody else' });
  const engine = createSyncEngine(db, api);
  await engine.attach('someone');
  await engine.sync();
  expect(asked).toEqual([]);
});

/** An edit whose row goes after it was read, just as it is written. */
async function editWhileGone(wiped: boolean) {
  const { db, raw } = await openTestDb();
  await seedCategories(db);
  const racing = new Proxy(db, {
    get(target, key) {
      if (key === 'insert' || key === 'update') {
        if (wiped)
          raw
            .prepare("insert or replace into settings (key, value) values ('sync_wipes', '1')")
            .all();
        raw.prepare('delete from categories where id = ?').all(rent.id);
      }
      const value = Reflect.get(target, key) as unknown;
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  const writes = createWrites(racing, { now: () => new Date(), newId: () => '' });
  const edit = writes.update('categories', rent.id, { name: 'Flat rent' });
  return { edit, rows: () => raw.prepare('select name from categories where id = ?').all(rent.id) };
}

it('keeps an edit to a row that was dropped while it was being made', async () => {
  const { edit, rows } = await editWhileGone(false);
  await edit;
  expect(rows()).toEqual([{ name: 'Flat rent' }]);
});

it('does not bring back a row that a wipe removed while it was being edited', async () => {
  const { edit, rows } = await editWhileGone(true);
  await expect(edit).rejects.toThrow('Removed while being changed');
  expect(rows()).toEqual([]);
});

it('notes when a sync finished', async () => {
  const { db } = await openTestDb();
  await seedCategories(db);
  const { api } = quietServer();
  const engine = createSyncEngine(db, api);
  await engine.attach('someone');
  expect(await readSetting(db, LAST_SYNCED)).toBeUndefined();
  expect(await engine.sync()).toBe(true);
  expect(Date.parse((await readSetting(db, LAST_SYNCED)) ?? '')).not.toBeNaN();
});

it('tells the writer after each change', async () => {
  const { db } = await openTestDb();
  await seedCategories(db);
  let told = 0;
  const writes = createWrites(db, {
    now: () => new Date(),
    newId: () => '00000000-0000-4000-9000-000000000001',
    afterWrite: () => told++,
  });
  await writes.update('categories', rent.id, { name: 'Rent' });
  await writes.remove('categories', rent.id);
  await writes.restore('categories', rent.id);
  expect(told).toBe(3);
});

it('says it pulled nothing when nobody is signed in', async () => {
  const { db } = await openTestDb();
  await seedCategories(db);
  expect(await createSyncEngine(db, quietServer().api).sync()).toBe(false);
});

it('asks about the phone’s data before a new account exists, and changes nothing', async () => {
  const { db } = await openTestDb();
  await seedCategories(db);
  const engine = createSyncEngine(db, quietServer().api);
  expect(await engine.roomForNewAccount()).toEqual({ needsWipe: false });
  await engine.attach('someone');
  expect(await engine.roomForNewAccount()).toMatchObject({ needsWipe: true });
  // Still theirs: asking removed nothing.
  expect(await readSetting(db, 'sync_account')).toBe('someone');
});
