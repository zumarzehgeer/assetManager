/**
 * Refresh tokens (plan section 8). Each is used once and replaced. The one just replaced works
 * once more for a minute, in case the answer never arrived (F29); any other reuse means the
 * token was copied, so every token descended from it stops working.
 */
import { and, eq, isNull, lt, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';

import { first, type Db } from '../db/client';
import { refreshTokens } from '../db/schema';
import { lockUser } from './account';
import { hashToken, newRefreshToken } from './secrets';

export const REFRESH_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
export const GRACE_MS = 60 * 1000;
/** Kept this long after they expire, so an old copy being used still ends the ones after it. */
const KEPT_AFTER_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000;

export async function createRefreshToken(db: Db, userId: string, deviceName?: string | null) {
  const token = newRefreshToken(userId);
  const rows = await db
    .insert(refreshTokens)
    .values({
      userId,
      tokenHash: hashToken(token),
      deviceName,
      expiresAt: new Date(Date.now() + REFRESH_LIFETIME_MS).toISOString(),
    })
    .returning({ id: refreshTokens.id });
  return { id: first(rows).id, token };
}

const findToken = async (db: Db, token: string) => {
  const [row] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, hashToken(token)));
  return row;
};

/** Whose token it claims to be. Only finding it by its hash shows that it is real. */
const ownerOf = (token: string) => z.uuid().safeParse(token.split('.')[0]).data;

/** Leaves alone what is already revoked, so the first time stays on record. */
const revokeWhere = async (db: Db, which: SQL) => {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date().toISOString() })
    .where(and(which, isNull(refreshTokens.revokedAt)));
};

/** Revokes a token and everything that replaced it. */
const revokeChain = (db: Db, from: string) =>
  // In one query, as a phone in daily use leaves a chain of hundreds.
  revokeWhere(
    db,
    sql`${refreshTokens.id} in (
      with recursive chain (id, next) as (
        select t.id, t.replaced_by from refresh_tokens t where t.id = ${from}
        union
        select t.id, t.replaced_by from refresh_tokens t join chain on t.id = chain.next
      )
      select id from chain
    )`,
  );

/** Removes the tokens that expired long ago, which can no longer do anything. */
export async function removeOldTokens(db: Db) {
  const before = new Date(Date.now() - KEPT_AFTER_EXPIRY_MS).toISOString();
  await db.delete(refreshTokens).where(lt(refreshTokens.expiresAt, before));
}

export const revokeAll = (db: Db, userId: string) =>
  revokeWhere(db, eq(refreshTokens.userId, userId));

export async function endSession(db: Db, token: string) {
  const owner = ownerOf(token);
  if (!owner) return;
  await db.transaction(async (tx) => {
    await lockUser(tx, owner);
    const row = await findToken(tx, token);
    if (row) await revokeChain(tx, row.id);
  });
}

type Rotation =
  { userId: string; refreshToken: string } | { refused: 'session_expired' | 'account_deleted' };

/** Trades a refresh token for a new one. Refusals are returned, so revocations still commit. */
export function rotate(db: Db, token: string): Promise<Rotation> {
  return db.transaction(async (tx): Promise<Rotation> => {
    const expired = { refused: 'session_expired' } as const;
    const owner = ownerOf(token);
    if (!owner) return expired;
    // One change to a person's tokens at a time, so two refreshes can't both build on the
    // same one. A password change waits too, and so revokes what is issued here.
    if (!(await lockUser(tx, owner))) return { refused: 'account_deleted' };
    const row = await findToken(tx, token);
    if (!row) return expired;
    // Reuse is looked for first: an old token coming back still ends the ones after it.
    const tooOld = Date.parse(row.expiresAt) <= Date.now();

    const issue = async () => {
      const next = await createRefreshToken(tx, row.userId, row.deviceName);
      return { next, result: { userId: row.userId, refreshToken: next.token } };
    };

    if (!row.rotatedAt) {
      if (row.revokedAt) {
        // It may have been set aside for a retry; if its owner holds it after all, the
        // retry's token was someone else's.
        await revokeChain(tx, row.id);
        return expired;
      }
      if (tooOld) return expired;
      const { next, result } = await issue();
      await tx
        .update(refreshTokens)
        .set({ rotatedAt: new Date().toISOString(), replacedBy: next.id })
        .where(eq(refreshTokens.id, row.id));
      return result;
    }

    // Already replaced. `revokedAt` here means its one extra use is gone too.
    const [successor] = row.replacedBy
      ? await tx.select().from(refreshTokens).where(eq(refreshTokens.id, row.replacedBy))
      : [];
    const lostAnswer =
      !tooOld &&
      !row.revokedAt &&
      Date.now() - Date.parse(row.rotatedAt) <= GRACE_MS &&
      successor !== undefined &&
      !successor.rotatedAt &&
      !successor.revokedAt;
    if (!lostAnswer) {
      await revokeChain(tx, row.id);
      return expired;
    }
    const { next, result } = await issue();
    // The unused one stops working, and points on to its replacement.
    await revokeWhere(tx, eq(refreshTokens.id, successor.id));
    await tx
      .update(refreshTokens)
      .set({ replacedBy: next.id })
      .where(eq(refreshTokens.id, successor.id));
    await tx
      .update(refreshTokens)
      .set({ replacedBy: next.id, revokedAt: new Date().toISOString() })
      .where(eq(refreshTokens.id, row.id));
    return result;
  });
}
