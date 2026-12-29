/**
 * The phone's side of sync (plan section 7): push what changed here, then pull what changed
 * elsewhere. It knows nothing of HTTP; `SyncApi` is whatever reaches the server.
 *
 * With `seed.ts` and `generate.ts`, the only code besides `writes.ts` that writes synced rows.
 *
 * Nothing here is one database transaction, so each step that deletes is ordered to be safe
 * if the app is closed half way: what was synced is forgotten first, so it downloads again.
 */
import {
  SYNC_BATCH_SIZE,
  SYNC_TABLES,
  syncSchemas,
  type ApiError,
  type PullResponse,
  type PushRequest,
  type PushResponse,
  type SyncTable,
} from '@asset-manager/contracts';
import { and, eq, getTableColumns, inArray, isNotNull, isNull, like, or, sql } from 'drizzle-orm';

import * as schema from './schema';
import { SEEDED_AT, seedCategories, STARTING_CATEGORIES } from './seed';
import {
  GENERATED_THROUGH_PREFIX,
  readSetting,
  removeSetting,
  LAST_SYNCED,
  SYNC_ACCOUNT,
  SYNC_CURSOR,
  SYNC_DATABASE,
  SYNC_DETACHED,
  SYNC_FULL,
  SYNC_RESYNC,
  SYNC_STUCK,
  SYNC_WIPES,
  writeSetting,
} from './settings';
import { tableFor } from './tables';
import type { Db } from './types';

/**
 * Each call names the account the rows belong to, and is refused if someone else is signed
 * in by the time it is sent. `database` is the one this phone last synced with, if any: both
 * throw an error with `code: 'database_changed'` if the server now uses another.
 */
export interface SyncApi {
  /** Who is signed in, or null. */
  userId(): Promise<string | null>;
  /** Results come back in the order the rows were sent. */
  push(rows: PushRequest['rows'], userId: string, database?: string): Promise<PushResponse>;
  /** Throws an error with `code: 'resync_required'` if this phone is too far behind. */
  pull(since: number, full: boolean, userId: string, database?: string): Promise<PullResponse>;
}

/**
 * Keeps a batch under the server's 1 MB body limit: a character is at most 3 bytes, and long
 * notes could otherwise make 500 rows too big to ever send.
 */
export const BATCH_CHARS = 300_000;

/**
 * Rows written by one statement. Each statement is saved to storage on its own, so a first
 * download of thousands of rows would be slow one at a time. Well under SQLite's limits.
 */
const ROWS_AT_ONCE = 100;

const CHILDREN_FIRST = [...SYNC_TABLES].reverse();

type Sent = { table: SyncTable; row: { id: string; updatedAt: string } };
/** Rows that didn't go through, by `table:id`, with the version that was tried. */
type Stuck = Record<string, { at: string; status: 'invalid' | 'missing_parent' }>;

/** The columns of a row that point at another row. */
const LINKS = ['categoryId', 'assetId', 'liabilityId', 'recurringRuleId'] as const;
const linksOf = (row: object) =>
  LINKS.map((link) => (row as Partial<Record<(typeof LINKS)[number], string | null>>)[link]).filter(
    (id): id is string => Boolean(id),
  );

/** Runs `work` on the IDs a chunk at a time, to stay under the database's limit on values. */
async function inChunks(ids: string[], work: (chunk: string[]) => Promise<unknown>) {
  for (let i = 0; i < ids.length; i += SYNC_BATCH_SIZE) {
    await work(ids.slice(i, i + SYNC_BATCH_SIZE));
  }
}

const keyOf = ({ table, row }: Sent) => `${table}:${row.id}`;

async function dirtyRows(db: Db): Promise<Sent[]> {
  const found: Sent[] = [];
  for (const table of SYNC_TABLES) {
    const from = tableFor(table);
    for (const stored of await db.select().from(from).where(eq(from.dirty, true))) {
      const { userId: _owner, dirty: _dirty, ...row } = stored;
      found.push({ table, row });
    }
  }
  return found;
}

const readStuck = async (db: Db): Promise<Stuck> =>
  JSON.parse((await readSetting(db, SYNC_STUCK)) ?? '{}') as Stuck;

/** How many rows the server wouldn't take and that haven't been edited since. */
export async function stuckCount(db: Db): Promise<number> {
  const stuck = await readStuck(db);
  return (await dirtyRows(db)).filter((s) => stuck[keyOf(s)]?.at === s.row.updatedAt).length;
}

/** The starting categories as they arrived are not anyone's work. */
const isWork = (row: { updatedAt: string }) => row.updatedAt !== SEEDED_AT;

/** What would be lost by wiping everything now (F27). */
export async function unsyncedCount(db: Db): Promise<number> {
  return (await dirtyRows(db)).filter((s) => isWork(s.row)).length;
}

function batches(rows: Sent[]): Sent[][] {
  const made: Sent[][] = [];
  let size = 0;
  for (const row of rows) {
    const length = JSON.stringify(row).length;
    const last = made.at(-1);
    if (!last || last.length >= SYNC_BATCH_SIZE || size + length > BATCH_CHARS) {
      made.push([row]);
      size = length;
    } else {
      last.push(row);
      size += length;
    }
  }
  return made;
}

async function push(db: Db, api: SyncApi, account: string) {
  const before = await readStuck(db);
  const dirty = await dirtyRows(db);
  // A refused row waits for an edit; one missing its parent is worth sending again.
  const waits = (s: Sent) =>
    before[keyOf(s)]?.status === 'invalid' && before[keyOf(s)]?.at === s.row.updatedAt;
  const stuck: Stuck = {};
  for (const sent of dirty.filter(waits)) {
    stuck[keyOf(sent)] = { at: sent.row.updatedAt, status: 'invalid' };
  }
  await writeSetting(db, SYNC_STUCK, JSON.stringify(stuck));

  // `dirty` is in table order, so parents go first.
  for (const batch of batches(dirty.filter((s) => !waits(s)))) {
    const known = await readSetting(db, SYNC_DATABASE);
    const { results, database } = await api.push(batch, account, known);
    // Before any row counts as sent, so it is always known which database has it.
    if (database !== known) await writeSetting(db, SYNC_DATABASE, database);
    const settled = new Map<SyncTable, Sent['row'][]>();
    for (const [i, sent] of batch.entries()) {
      const status = results[i]?.status;
      if (status === 'invalid' || status === 'missing_parent') {
        stuck[keyOf(sent)] = { at: sent.row.updatedAt, status };
      }
      if (status !== 'accepted' && status !== 'rejected') continue;
      settled.set(sent.table, [...(settled.get(sent.table) ?? []), sent.row]);
    }
    for (const [name, rows] of settled) {
      const table = tableFor(name);
      for (let i = 0; i < rows.length; i += ROWS_AT_ONCE) {
        // A row edited while it was on its way stays dirty (F23).
        const asSent = rows
          .slice(i, i + ROWS_AT_ONCE)
          .map((row) => and(eq(table.id, row.id), eq(table.updatedAt, row.updatedAt)));
        await db
          .update(table)
          .set({ dirty: false, userId: account })
          .where(or(...asSent));
      }
    }
    await writeSetting(db, SYNC_STUCK, JSON.stringify(stuck));
  }
}

type Row = Record<string, unknown>;

/** Adds rows of one table, or replaces them with what the server has. */
async function upsert(db: Db, name: SyncTable, rows: Row[]) {
  const table = tableFor(name);
  // Every column takes the value from the row that was to be added.
  const set = Object.fromEntries(
    Object.entries(getTableColumns(table)).map(([key, column]) => [
      key,
      sql`excluded.${sql.identifier(column.name)}`,
    ]),
  );
  // One statement, so an edit can't slip between the check and the write.
  await db
    .insert(table)
    .values(rows as (typeof table.$inferInsert)[])
    .onConflictDoUpdate({
      target: table.id,
      set,
      // A local edit that is newer and not yet sent is kept.
      setWhere: sql`${table.dirty} = 0 or ${table.updatedAt} <= excluded.${sql.identifier(table.updatedAt.name)}`,
    });
}

/** Writes a page of rows. False if one of them couldn't be read. */
async function apply(db: Db, account: string, rows: PullResponse['rows']): Promise<boolean> {
  let readable = true;
  // Rows of the same table that follow each other go in together, so the order stays the server's.
  let group: { name: SyncTable; rows: Row[] } | undefined;
  for (const { table: name, row } of rows) {
    const parsed = syncSchemas[name].safeParse(row);
    // Only a newer app could have written it; this one is asked to update (F18).
    if (!parsed.success) {
      readable = false;
      continue;
    }
    if (group && (group.name !== name || group.rows.length >= ROWS_AT_ONCE)) {
      await upsert(db, group.name, group.rows);
      group = undefined;
    }
    group ??= { name, rows: [] };
    group.rows.push({ ...parsed.data, userId: account, dirty: false });
  }
  if (group) await upsert(db, group.name, group.rows);
  return readable;
}

async function pull(db: Db, api: SyncApi, account: string) {
  let cursor = Number((await readSetting(db, SYNC_CURSOR)) ?? 0);
  // Remembered, so a download from the start that is interrupted carries on as one.
  const full = cursor === 0 || (await readSetting(db, SYNC_FULL)) !== undefined;
  if (full) await writeSetting(db, SYNC_FULL, 'yes');
  let readAll = true;
  for (;;) {
    const known = await readSetting(db, SYNC_DATABASE);
    const page = await api.pull(cursor, full, account, known);
    if (page.database !== known) await writeSetting(db, SYNC_DATABASE, page.database);
    readAll = (await apply(db, account, page.rows)) && readAll;
    cursor = page.cursor;
    // Not saved past a row this app couldn't read, so an updated app gets it. Until then each
    // sync downloads those pages again: that costs data use, not data.
    if (readAll) await writeSetting(db, SYNC_CURSOR, String(cursor));
    if (!page.hasMore) break;
  }
  if (readAll) await removeSetting(db, SYNC_FULL);
}

const hasCode = (error: unknown, code: ApiError['code']) =>
  (error as { code?: string }).code === code;

/** Forgets what has been synced, so the next pull brings everything. */
async function forgetCursor(db: Db) {
  await removeSetting(db, SYNC_CURSOR);
  await removeSetting(db, SYNC_FULL);
}

/** Deletes rows by ID. With `cleanOnly`, a row edited meanwhile is left alone. */
const deleteIds = (db: Db, name: SyncTable, ids: string[], cleanOnly = false) =>
  inChunks(ids, (chunk) => {
    const table = tableFor(name);
    const inChunk = inArray(table.id, chunk);
    return db.delete(table).where(cleanOnly ? and(inChunk, eq(table.dirty, false)) : inChunk);
  });

/** Every row of every synced table, edited or not, gets the same change. */
async function updateAll(db: Db, set: { dirty: true } | { userId: null }) {
  for (const name of SYNC_TABLES) await db.update(tableFor(name)).set(set);
}

/** Some deletes were missed for good: keep what hasn't been sent, to fetch the rest (F22). */
async function dropSynced(db: Db) {
  // Noted first, so it is finished later if the app is closed half way.
  await writeSetting(db, SYNC_RESYNC, 'yes');
  await forgetCursor(db);
  // What an unsent row hangs on stays, and is sent with it: the server may have purged it.
  const needed = new Set<string>();
  const plan: { name: SyncTable; drop: string[]; keep: string[] }[] = [];
  // All read first, then all changed, so an edit has the least time to slip in between.
  for (const name of CHILDREN_FIRST) {
    const drop: string[] = [];
    const keep: string[] = [];
    for (const row of await db.select().from(tableFor(name))) {
      if (!row.dirty && !needed.has(row.id)) {
        drop.push(row.id);
        continue;
      }
      if (!row.dirty) keep.push(row.id);
      for (const id of linksOf(row)) needed.add(id);
    }
    plan.push({ name, drop, keep });
  }
  for (const { name, drop, keep } of plan) {
    await deleteIds(db, name, drop, true);
    const table = tableFor(name);
    await inChunks(keep, (chunk) =>
      db.update(table).set({ dirty: true }).where(inArray(table.id, chunk)),
    );
  }
  await removeSetting(db, SYNC_RESYNC);
}

/**
 * The server's database was restored from a backup, and may lack what this phone already sent:
 * send all of it again, then download everything. The later edit still wins, row by row. A row
 * deleted elsewhere so long ago that the server has purged it can come back from a phone that
 * never heard; that is better than losing rows.
 */
async function startOver(db: Db) {
  // The database is forgotten last, so if the app is closed half way this is done again.
  await updateAll(db, { dirty: true });
  await forgetCursor(db);
  await removeSetting(db, SYNC_DATABASE);
}

async function pushAndPull(db: Db, api: SyncApi, account: string) {
  await push(db, api, account);
  try {
    await pull(db, api, account);
  } catch (error) {
    if (!hasCode(error, 'resync_required')) throw error;
    await dropSynced(db);
    // Rows kept for what hangs on them go up first, or those entries stay stuck.
    await push(db, api, account);
    await pull(db, api, account);
  }
}

/** False if there was nobody to sync for, so nothing was pulled. */
async function syncNow(db: Db, api: SyncApi): Promise<boolean> {
  const account = await readSetting(db, SYNC_ACCOUNT);
  // This phone's rows only ever go to the account they belong to.
  if (!account || (await api.userId()) !== account) return false;
  if (await readSetting(db, SYNC_RESYNC)) await dropSynced(db);
  // Synced by a version of the app that didn't note which database it was.
  if ((await readSetting(db, SYNC_CURSOR)) && !(await readSetting(db, SYNC_DATABASE))) {
    await startOver(db);
  }
  try {
    await pushAndPull(db, api, account);
  } catch (error) {
    if (!hasCode(error, 'database_changed')) throw error;
    await startOver(db);
    await pushAndPull(db, api, account);
  }
  await writeSetting(db, LAST_SYNCED, new Date().toISOString());
  return true;
}

interface Doomed {
  table: SyncTable;
  id: string;
  /** Would be lost for good. */
  unsent: boolean;
}

const STARTING_IDS = new Set(STARTING_CATEGORIES.map((c) => c.id));

/**
 * The rows that go when another account takes over the phone: the old account's, and whatever
 * hangs on them. Rows without an owner are the old account's too, unless they were added after
 * signing out and keeping the data.
 */
async function rowsOfAccount(db: Db, account: string, detached: boolean): Promise<Doomed[]> {
  const doomed: Doomed[] = [];
  const gone = new Set<string>();
  // Parents come first, so what hangs on them is found in one pass.
  for (const table of SYNC_TABLES) {
    for (const row of await db.select().from(tableFor(table))) {
      const theirs = row.userId === account || (!detached && row.userId === null);
      if (!theirs && !linksOf(row).some((id) => gone.has(id))) continue;
      doomed.push({ table, id: row.id, unsent: row.dirty && isWork(row) });
      // A starting category comes straight back.
      if (!STARTING_IDS.has(row.id)) gone.add(row.id);
    }
  }
  return doomed;
}

/** After rows are removed: their rules start over, and the starting categories return. */
async function tidyAfterWipe(db: Db) {
  await db.delete(schema.settings).where(like(schema.settings.key, `${GENERATED_THROUGH_PREFIX}%`));
  await seedCategories(db);
}

/** Noted before and after a wipe, so an edit under way can tell (see writes.ts). */
async function countWipe(db: Db) {
  await writeSetting(db, SYNC_WIPES, String(Number(await readSetting(db, SYNC_WIPES)) + 1));
}

async function forgetSync(db: Db) {
  await forgetCursor(db);
  await removeSetting(db, SYNC_DATABASE);
  await removeSetting(db, SYNC_RESYNC);
  await removeSetting(db, SYNC_STUCK);
  // The next account hasn't synced yet, whatever the last one did.
  await removeSetting(db, LAST_SYNCED);
}

/** What would go if another account took over this phone. */
async function rowsOfOthers(db: Db, account: string) {
  const detached = (await readSetting(db, SYNC_DETACHED)) !== undefined;
  return rowsOfAccount(db, account, detached);
}

const unsentCount = (rows: { unsent: boolean }[]) => rows.filter((row) => row.unsent).length;

export type Attached = { needsWipe: false } | { needsWipe: true; unsynced: number };

/**
 * Makes this phone's data belong to an account, at sign-in. Another account's rows are only
 * removed if `wipeOthers` says the person has agreed to it (F33).
 */
async function attach(db: Db, userId: string, wipeOthers: boolean): Promise<Attached> {
  const before = await readSetting(db, SYNC_ACCOUNT);
  if (before === userId) {
    await removeSetting(db, SYNC_DETACHED);
    return { needsWipe: false };
  }
  if (before) {
    const doomed = await rowsOfOthers(db, before);
    if (!wipeOthers) return { needsWipe: true, unsynced: unsentCount(doomed) };
    await forgetSync(db);
    await countWipe(db);
    for (const name of CHILDREN_FIRST) {
      await deleteIds(
        db,
        name,
        doomed.filter((d) => d.table === name).map((d) => d.id),
      );
    }
    await tidyAfterWipe(db);
    await countWipe(db);
  } else {
    await forgetSync(db);
  }
  // Whatever is left was never sent to anyone else, so all of it goes up (F11).
  await updateAll(db, { dirty: true });
  await writeSetting(db, SYNC_ACCOUNT, userId);
  await removeSetting(db, SYNC_DETACHED);
  return { needsWipe: false };
}

/**
 * Whether signing in as someone new would remove another account's data from this phone. Used
 * before an account is created, so giving up at the question leaves nothing behind.
 */
async function roomForNewAccount(db: Db): Promise<Attached> {
  const before = await readSetting(db, SYNC_ACCOUNT);
  if (!before) return { needsWipe: false };
  return { needsWipe: true, unsynced: unsentCount(await rowsOfOthers(db, before)) };
}

export interface SignOut {
  keep: boolean;
  /** The account no longer exists, so kept data may join any account. */
  accountGone?: boolean;
}

async function signOut(db: Db, { keep, accountGone }: SignOut) {
  const account = await readSetting(db, SYNC_ACCOUNT);
  if (keep && account && !accountGone) {
    // Marked as theirs, once. After that, what is added belongs to nobody, even if another
    // sign-in was started and given up.
    if ((await readSetting(db, SYNC_DETACHED)) === undefined) {
      for (const name of SYNC_TABLES) {
        const table = tableFor(name);
        await db.update(table).set({ userId: account }).where(isNull(table.userId));
      }
      await writeSetting(db, SYNC_DETACHED, 'yes');
    }
    return;
  }
  await forgetSync(db);
  if (keep) {
    await updateAll(db, { userId: null });
  } else {
    await countWipe(db);
    for (const name of CHILDREN_FIRST) {
      const table = tableFor(name);
      // Without a condition, SQLite empties the table at once and tells no open screen (see
      // `onTableChange`), which would go on showing what was removed.
      await db.delete(table).where(isNotNull(table.id));
    }
    await tidyAfterWipe(db);
    // Again once it is done, for an edit that began between the deletes (see writes.ts).
    await countWipe(db);
  }
  await removeSetting(db, SYNC_ACCOUNT);
  await removeSetting(db, SYNC_DETACHED);
}

/** Everything that moves rows in bulk takes turns, so only one sync runs at a time. */
export function createSyncEngine(db: Db, api: SyncApi) {
  let last: Promise<unknown> = Promise.resolve();
  let waiting: Promise<boolean> | null = null;

  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const done = last.then(work, work);
    last = done.catch(() => {});
    return done;
  };
  /** A sync asked for after this must run after it, not join one already queued. */
  const changeAccount = <T>(work: () => Promise<T>) => {
    waiting = null;
    return inTurn(work);
  };

  return {
    /** Asked again before it has started, it is the same sync. True if it pulled. */
    sync(): Promise<boolean> {
      if (waiting) return waiting;
      const queued: Promise<boolean> = inTurn(() => {
        if (waiting === queued) waiting = null;
        return syncNow(db, api);
      });
      waiting = queued;
      return queued;
    },
    attach: (userId: string, wipeOthers = false) =>
      changeAccount(() => attach(db, userId, wipeOthers)),
    /** For a brand-new account: whether another account's data is in the way. */
    roomForNewAccount: () => inTurn(() => roomForNewAccount(db)),
    signOut: (how: SignOut) => changeAccount(() => signOut(db, how)),
  };
}
