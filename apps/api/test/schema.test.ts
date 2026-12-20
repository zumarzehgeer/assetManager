/** The database's own guards, which hold whatever a route gets wrong. */
import { ASSET_TYPES } from '@asset-manager/contracts';
import { CATEGORY_KINDS, ENTRY_KINDS, ENTRY_STATUSES } from '@asset-manager/core';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as schema from '../src/db/schema';
import { openTestDb } from './db';

let database: Awaited<ReturnType<typeof openTestDb>>;
let alice: string;
let bob: string;

beforeAll(async () => {
  database = await openTestDb();
  const made = await database.db
    .insert(schema.users)
    .values(
      ['a@example.com', 'b@example.com'].map((email) => ({ email, passwordHash: 'x', name: 'x' })),
    )
    .returning({ id: schema.users.id });
  [alice, bob] = made.map((u) => u.id) as [string, string];
});
afterAll(() => database.close());

let next = 0;
const uuid = () => `00000000-0000-4000-9000-${String(++next).padStart(12, '0')}`;
const stamps = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };

const category = (userId: string, id = uuid()) => ({
  ...stamps,
  id,
  userId,
  name: 'Rent',
  kind: 'expense' as const,
  isEssential: true,
  icon: 'house',
  colour: 'blue',
  sortOrder: 0,
  archived: false,
});
const entry = (userId: string, categoryId: string | null, over: object = {}) => ({
  ...stamps,
  id: uuid(),
  userId,
  kind: 'expense' as const,
  amountPaise: 100,
  date: '2026-01-02',
  status: 'confirmed' as const,
  categoryId,
  ...over,
});

const breaks = (query: PromiseLike<unknown>, constraint: string) =>
  expect(Promise.resolve(query)).rejects.toMatchObject({ cause: { constraint } });

describe('the database', () => {
  it('keeps one person’s rows out of another’s reach', async () => {
    const { db } = database;
    const rent = category(alice);
    await db.insert(schema.categories).values(rent);
    // Bob knows the ID, and still cannot point at it.
    await breaks(db.insert(schema.entries).values(entry(bob, rent.id)), 'entries_category');
    // The same ID under Bob is a different row, and changes nothing of Alice's.
    await db.insert(schema.categories).values({ ...category(bob, rent.id), name: 'Mine' });
    const hers = await db
      .select({ name: schema.categories.name })
      .from(schema.categories)
      .where(eq(schema.categories.userId, alice));
    expect(hers).toEqual([{ name: 'Rent' }]);
  });

  it('takes a batch in any order, checking links when it commits', async () => {
    const parent = category(alice);
    await database.db.transaction(async (tx) => {
      await tx.insert(schema.entries).values(entry(alice, parent.id));
      await tx.insert(schema.categories).values(parent);
    });
  });

  it('defers every link between synced tables', async () => {
    const result = await database.db.execute(sql`
      select conname from pg_constraint
      where contype = 'f' and confrelid <> 'users'::regclass and not condeferred`);
    expect(result).toMatchObject({ rows: [] });
  });

  it('refuses an entry that does not fit its kind', async () => {
    const rent = category(alice);
    const { db } = database;
    await db.insert(schema.categories).values(rent);
    const add = (over: object) => db.insert(schema.entries).values(entry(alice, rent.id, over));
    await breaks(add({ amountPaise: 0 }), 'entries_amount');
    await breaks(add({ kind: 'asset_cost' }), 'entries_links');
    await breaks(add({ categoryId: null }), 'entries_links');
    await breaks(add({ status: 'lost' }), 'entries_status');
  });

  it('numbers every new row higher than the last', async () => {
    const rows = await database.db
      .insert(schema.categories)
      .values([category(alice), category(alice)])
      .returning({ version: schema.categories.serverVersion });
    const [first, second] = rows.map((r) => r.version);
    expect(second).toBeGreaterThan(Number(first));
  });

  it('removes everything a person had when they are deleted', async () => {
    const { db } = database;
    const theirs = category(bob);
    await db.insert(schema.categories).values(theirs);
    await db.insert(schema.entries).values(entry(bob, theirs.id));
    await db.delete(schema.users).where(eq(schema.users.id, bob));
    const left = await db.select().from(schema.entries).where(eq(schema.entries.userId, bob));
    expect(left).toEqual([]);
  });

  it('allows the same choices as the app', () => {
    expect(schema.entries.kind.enumValues).toEqual(ENTRY_KINDS);
    expect(schema.entries.status.enumValues).toEqual(ENTRY_STATUSES);
    expect(schema.categories.kind.enumValues).toEqual(CATEGORY_KINDS);
    expect(schema.assets.type.enumValues).toEqual(ASSET_TYPES);
  });
});
