/**
 * Tells phones when the database was restored from a backup. It may then lack rows they have
 * already sent, and its versions run behind the ones they have seen, so they start over.
 */
import { databaseChanged } from '../errors';
import { first, type Db } from './client';
import { databaseIdentity } from './schema';

const read = (db: Db) => db.select({ id: databaseIdentity.id }).from(databaseIdentity);

/** Read each time, not remembered: a database can be restored while the server runs. */
export async function databaseId(db: Db): Promise<string> {
  const [known] = await read(db);
  if (known) return known.id;
  // New, or just restored. If two requests get here at once, both use the first one's.
  await db.insert(databaseIdentity).values({}).onConflictDoNothing();
  return first(await read(db)).id;
}

/** Refuses a phone that last synced with another database. Returns this one's ID. */
export async function checkDatabase(db: Db, known: string | undefined): Promise<string> {
  const id = await databaseId(db);
  if (known !== undefined && known !== id) throw databaseChanged();
  return id;
}
