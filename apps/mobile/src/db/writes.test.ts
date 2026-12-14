import { addDays, ASSET_PURCHASES_CATEGORY_ID, localDate } from '@asset-manager/core';

import { uuidv7 } from './ids';
import { categoriesQuery, entriesInMonthQuery, recurringRulesQuery } from './queries';
import { entries } from './schema';
import { OTHER_EXPENSE_CATEGORY_ID, seedCategories } from './seed';
import { openTestDb } from './testing/testDb';
import { addIfAbsent, createWrites, type NewValues } from './writes';

async function setup() {
  const { db } = await openTestDb();
  await seedCategories(db);
  let clock = Date.parse('2026-12-07T10:00:00.000Z');
  let made = 0;
  const writes = createWrites(db, {
    now: () => new Date((clock += 1000)),
    newId: () => uuidv7(clock, new Uint8Array(10).fill(++made)),
  });
  return { db, writes };
}

const spend: NewValues<'entries'> = {
  kind: 'expense',
  amountPaise: 25_000,
  date: '2026-12-07',
  status: 'confirmed',
  categoryId: OTHER_EXPENSE_CATEGORY_ID,
  assetId: null,
  liabilityId: null,
  recurringRuleId: null,
  note: null,
};

describe('writes', () => {
  it('stamps a new row and marks it for sync', async () => {
    const { db, writes } = await setup();
    const id = await writes.create('entries', spend);
    const [row] = await entriesInMonthQuery(db, '2026-12');
    expect(row).toMatchObject({
      ...spend,
      id,
      createdAt: '2026-12-07T10:00:01.000Z',
      updatedAt: '2026-12-07T10:00:01.000Z',
      deletedAt: null,
      userId: null,
      dirty: true,
    });
  });

  it('refuses a row the server would refuse', async () => {
    const { db, writes } = await setup();
    await expect(writes.create('entries', { ...spend, amountPaise: 0 })).rejects.toThrow();
    await expect(writes.create('entries', { ...spend, categoryId: null })).rejects.toThrow();
    expect(await db.select().from(entries)).toEqual([]);
  });

  it('moves updatedAt on and marks the row dirty again', async () => {
    const { db, writes } = await setup();
    const id = await writes.create('entries', spend);
    await db.update(entries).set({ dirty: false });
    await writes.update('entries', id, { amountPaise: 30_000 });
    const [row] = await entriesInMonthQuery(db, '2026-12');
    expect(row).toMatchObject({
      amountPaise: 30_000,
      createdAt: '2026-12-07T10:00:01.000Z',
      updatedAt: '2026-12-07T10:00:02.000Z',
      dirty: true,
    });
  });

  // So runway counts it against a balance typed in while it was still waiting (F13).
  it('counts a pending entry as logged when it is confirmed', async () => {
    const { db, writes } = await setup();
    const id = await writes.create('entries', { ...spend, status: 'pending' });
    await writes.update('entries', id, { status: 'confirmed' });
    await writes.update('entries', id, { note: 'paid' });
    const [row] = await entriesInMonthQuery(db, '2026-12');
    expect(row?.createdAt).toBe('2026-12-07T10:00:02.000Z');
  });

  it('does the same for a skipped entry that is confirmed after all', async () => {
    const { db, writes } = await setup();
    const id = await writes.create('entries', { ...spend, status: 'skipped' });
    await writes.update('entries', id, { status: 'confirmed' });
    const [row] = await entriesInMonthQuery(db, '2026-12');
    expect(row?.createdAt).toBe('2026-12-07T10:00:02.000Z');
  });

  it('leaves a row that is already there when adding one with a fixed ID', async () => {
    const { db, writes } = await setup();
    const id = await writes.create('entries', { ...spend, status: 'skipped' });
    const at = '2026-12-07T00:00:00.000Z';
    const row = { ...spend, id, createdAt: at, updatedAt: at, deletedAt: null };
    await addIfAbsent(db, 'entries', row);
    expect(await db.select().from(entries)).toMatchObject([{ status: 'skipped' }]);
  });

  it('soft deletes, and can undo it', async () => {
    const { db, writes } = await setup();
    const id = await writes.create('entries', spend);
    await db.update(entries).set({ dirty: false });
    await writes.remove('entries', id);
    expect(await db.select().from(entries)).toMatchObject([{ dirty: true }]);
    expect(await entriesInMonthQuery(db, '2026-12')).toEqual([]);
    expect(await db.select().from(entries)).toHaveLength(1);
    await expect(writes.update('entries', id, { note: 'x' })).rejects.toThrow('No such row');

    await db.update(entries).set({ dirty: false });
    await writes.restore('entries', id);
    expect(await entriesInMonthQuery(db, '2026-12')).toMatchObject([
      { deletedAt: null, updatedAt: '2026-12-07T10:00:04.000Z', dirty: true },
    ]);
  });

  it('only restores a row that was removed', async () => {
    const { writes } = await setup();
    const id = await writes.create('entries', spend);
    await expect(writes.restore('entries', id)).rejects.toThrow('No removed row');
    await expect(writes.restore('entries', 'nothing')).rejects.toThrow('No removed row');
  });

  it('refuses an entry dated after today (F42)', async () => {
    const { writes } = await setup();
    const tomorrow = addDays(localDate(new Date('2026-12-07T10:00:00.000Z')), 1);
    await expect(writes.create('entries', { ...spend, date: tomorrow })).rejects.toThrow(
      'after today',
    );
    const id = await writes.create('entries', spend);
    await expect(writes.update('entries', id, { date: tomorrow })).rejects.toThrow('after today');
  });

  // The phone's clock can move back: a new time zone, a corrected date, or a synced entry.
  it('still lets you change or delete an entry that now looks future-dated', async () => {
    const { db, writes } = await setup();
    const id = await writes.create('entries', spend);
    await db.update(entries).set({ date: '2026-12-20' });

    await writes.update('entries', id, { note: 'Fixed' });
    await writes.update('entries', id, { date: '2026-12-20', amountPaise: 1 });
    await writes.remove('entries', id);
    await writes.restore('entries', id);
    expect(await entriesInMonthQuery(db, '2026-12')).toMatchObject([{ amountPaise: 1 }]);
  });

  it('never removes Asset purchases', async () => {
    const { db, writes } = await setup();
    await expect(writes.remove('categories', ASSET_PURCHASES_CATEGORY_ID)).rejects.toThrow();
    const names = (await categoriesQuery(db)).map((c) => c.name);
    expect(names).toContain('Asset purchases');
  });

  it('keeps "the last day" of a month through the database', async () => {
    const { db, writes } = await setup();
    const { date, status: _status, recurringRuleId: _rule, ...shared } = spend;
    await writes.create('recurringRules', {
      ...shared,
      frequency: 'monthly',
      dayOfMonth: 'last',
      startDate: date,
      isReliable: false,
      isActive: true,
    });
    const [rule] = await recurringRulesQuery(db);
    expect(rule?.dayOfMonth).toBe('last');
  });
});
