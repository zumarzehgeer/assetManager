/** Sends a phone what has changed since it last asked (plan section 7, point 3). */
import { SYNC_BATCH_SIZE, SYNC_TABLES, type PullResponse } from '@asset-manager/contracts';
import { and, asc, eq, gt } from 'drizzle-orm';

import { lockUser } from '../auth/account';
import type { Db } from '../db/client';
import { users } from '../db/schema';
import { accountDeleted, resyncRequired } from '../errors';
import { lockSync, TABLES, toRecord } from './records';

export function pullRows(
  db: Db,
  userId: string,
  { since, full }: { since: number; full?: boolean },
): Promise<Omit<PullResponse, 'database'>> {
  return db.transaction(async (tx) => {
    if (!(await lockUser(tx, userId, 'share'))) throw accountDeleted();
    await lockSync(tx, userId, 'read');
    const [user] = await tx
      .select({ purged: users.purgedVersion })
      .from(users)
      .where(eq(users.id, userId));
    // It hasn't seen some deletes, and they are gone (F22).
    if (since > 0 && !full && since < (user?.purged ?? 0)) throw resyncRequired();

    // One more than a page from each table is enough to fill the page and to know of another.
    const changed = [];
    for (const table of SYNC_TABLES) {
      const from = TABLES[table];
      const rows = await tx
        .select()
        .from(from)
        .where(and(eq(from.userId, userId), gt(from.serverVersion, since)))
        .orderBy(asc(from.serverVersion))
        .limit(SYNC_BATCH_SIZE + 1);
      changed.push(...rows.map((row) => ({ table, row, version: row.serverVersion })));
    }
    changed.sort((a, b) => a.version - b.version);
    const page = changed.slice(0, SYNC_BATCH_SIZE);
    const hasMore = changed.length > page.length;
    return {
      rows: page.map(({ table, row }) => ({ table, row: toRecord(table, row) })),
      // Once everything is sent, the phone has also "seen" every purged delete. Without this,
      // a download could end behind the last purge and be told to start again, for ever.
      cursor: hasMore
        ? (page.at(-1)?.version ?? since)
        : Math.max(page.at(-1)?.version ?? since, user?.purged ?? 0),
      hasMore,
    };
  });
}
