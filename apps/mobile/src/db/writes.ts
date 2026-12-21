/**
 * The only way the user changes synced rows. Every write is checked against the shared schema, stamped
 * and marked `dirty` for sync. Call these from user actions only: the app never rewrites
 * synced rows on its own (F45). The exceptions are the starting categories (seed.ts) and due
 * repeating entries (generate.ts), which are only ever added, and sync (sync.ts).
 */
import { syncSchemas, type SyncTable } from '@asset-manager/contracts';
import { localDate } from '@asset-manager/core';
import { eq } from 'drizzle-orm';
import type { z } from 'zod';

import { readSetting, SYNC_WIPES } from './settings';
import { tableFor } from './tables';
import type { Db } from './types';

export type SyncRecord<T extends SyncTable> = z.infer<(typeof syncSchemas)[T]>;
/** What the user actually chooses; the rest is filled in here. */
export type NewValues<T extends SyncTable> = Omit<
  SyncRecord<T>,
  'id' | 'createdAt' | 'updatedAt' | 'deletedAt'
>;

export interface WriteContext {
  now: () => Date;
  newId: () => string;
  /** Told after each write, so a sync can be planned. */
  afterWrite?: () => void;
}

/**
 * Adds a row whose ID and timestamps the caller has fixed, unless that ID is already there:
 * for the repeating entries the app creates itself. An existing row is left exactly as it is.
 */
export async function addIfAbsent<T extends SyncTable>(
  db: Db,
  name: T,
  row: SyncRecord<T>,
): Promise<boolean> {
  const record = syncSchemas[name].parse(row) as SyncRecord<T>;
  const added = await db
    .insert(tableFor(name))
    .values({ ...record, dirty: true } as never)
    .onConflictDoNothing()
    .returning({ id: tableFor(name).id });
  return added.length > 0;
}

export function createWrites(db: Db, { now, newId, afterWrite }: WriteContext) {
  async function find(name: SyncTable, id: string) {
    const table = tableFor(name);
    const [row] = await db.select().from(table).where(eq(table.id, id));
    return row as (Record<string, unknown> & { deletedAt: string | null }) | undefined;
  }

  /** Checks a whole record, changed `at` that moment. Parsing drops the phone-only columns. */
  function check<T extends SyncTable>(name: T, values: object, at: Date, oldDate?: unknown) {
    const record = syncSchemas[name].parse({ ...values, updatedAt: at.toISOString() });
    // Money that has not moved yet would lower today's cash and runway (F42). Only a newly
    // chosen date is judged: if the clock moves back, you can still edit or delete the entry.
    if (name === 'entries') {
      const { date } = record as SyncRecord<'entries'>;
      if (date !== oldDate && date > localDate(at))
        throw new Error(`An entry cannot be dated after today: ${date}`);
    }
    return record as SyncRecord<T>;
  }

  /** Read before a row is, so a wipe in between can be told from a row dropped to be fetched again. */
  const wipes = () => readSetting(db, SYNC_WIPES);

  async function save(
    name: SyncTable,
    current: object,
    changes: object,
    at: Date,
    wipesBefore: string | undefined,
  ) {
    const { date } = current as { date?: unknown };
    const record = check(name, { ...current, ...changes }, at, date);
    const table = tableFor(name);
    const values = { ...record, dirty: true } as never;
    // Refused before as well as after: the starting categories are put back with the same IDs.
    if ((await wipes()) !== wipesBefore)
      throw new Error(`Removed while being changed: ${record.id}`);
    const updated = await db.update(table).set(values).where(eq(table.id, record.id)).returning();
    if (updated.length > 0) return;
    // The row is gone. A sync that drops rows to fetch them again must not lose the edit, but a
    // wipe is the person leaving: bringing the row back would send it to the next account.
    if ((await wipes()) !== wipesBefore)
      throw new Error(`Removed while being changed: ${record.id}`);
    await db.insert(table).values(values).onConflictDoUpdate({ target: table.id, set: values });
  }

  async function change(name: SyncTable, id: string, changes: object, at = now(), restamp = false) {
    const wipesBefore = await wipes();
    const current = await find(name, id);
    if (!current || current.deletedAt !== null) throw new Error(`No such row in ${name}: ${id}`);
    const createdAt = restamp ? at.toISOString() : current.createdAt;
    await save(name, current, { ...changes, id, createdAt }, at, wipesBefore);
  }

  return {
    /** Adds a row and returns its ID. */
    async create<T extends SyncTable>(name: T, values: NewValues<T>): Promise<string> {
      const at = now();
      const stamps = { id: newId(), createdAt: at.toISOString(), deletedAt: null };
      const record = check(name, { ...values, ...stamps }, at);
      await db.insert(tableFor(name)).values({ ...record, dirty: true } as never);
      afterWrite?.();
      return record.id;
    },

    async update<T extends SyncTable>(name: T, id: string, changes: Partial<NewValues<T>>) {
      // Confirming is when a pending or skipped entry is logged, which is what runway goes by (F13).
      const confirming =
        name === 'entries' &&
        (changes as { status?: string }).status === 'confirmed' &&
        (await find(name, id))?.status !== 'confirmed';
      await change(name, id, changes, now(), confirming);
      afterWrite?.();
    },

    /** Soft delete: the row stays, so the deletion can sync. */
    async remove(name: SyncTable, id: string) {
      const at = now();
      await change(name, id, { deletedAt: at.toISOString() }, at);
      afterWrite?.();
    },

    /** Brings back a removed row, for Undo. */
    async restore(name: SyncTable, id: string) {
      const wipesBefore = await wipes();
      const current = await find(name, id);
      if (!current || current.deletedAt === null) {
        throw new Error(`No removed row in ${name}: ${id}`);
      }
      await save(name, current, { deletedAt: null }, now(), wipesBefore);
      afterWrite?.();
    },
  };
}
