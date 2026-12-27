/** The 6-digit codes sent by email: one live code per person and purpose. */
import { and, eq, isNull, lt } from 'drizzle-orm';

import type { Db } from '../db/client';
import { emailCodes } from '../db/schema';
import { lockUser } from './account';
import { hashCode, newCode } from './secrets';

export const CODE_LIFETIME_MS = 15 * 60 * 1000;
const MAX_WRONG = 5;

type Purpose = (typeof emailCodes.$inferSelect)['purpose'];

const live = (userId: string, purpose: Purpose) =>
  and(eq(emailCodes.userId, userId), eq(emailCodes.purpose, purpose), isNull(emailCodes.usedAt));

/** Makes a new code, which cancels the one before. */
export async function issueCode(db: Db, secret: string, userId: string, purpose: Purpose) {
  const code = newCode();
  await db.transaction(async (tx) => {
    // Codes asked for at the same moment are made one after another.
    await lockUser(tx, userId);
    await tx
      .update(emailCodes)
      .set({ usedAt: new Date().toISOString() })
      .where(live(userId, purpose));
    await tx.insert(emailCodes).values({
      userId,
      purpose,
      codeHash: hashCode(secret, code),
      expiresAt: new Date(Date.now() + CODE_LIFETIME_MS).toISOString(),
    });
  });
  return code;
}

/** Removes the codes that have expired, used or not. */
export async function removeOldCodes(db: Db) {
  await db.delete(emailCodes).where(lt(emailCodes.expiresAt, new Date().toISOString()));
}

/** Uses up the code if it is right. A wrong guess counts, and the fifth cancels it. */
export function consumeCode(
  db: Db,
  secret: string,
  userId: string,
  purpose: Purpose,
  code: string,
) {
  return db.transaction(async (tx) => {
    // Guesses made at the same moment take turns, so each is counted.
    await lockUser(tx, userId);
    const [row] = await tx.select().from(emailCodes).where(live(userId, purpose)).for('update');
    if (!row || Date.parse(row.expiresAt) <= Date.now()) return false;
    const right = row.codeHash === hashCode(secret, code);
    const attempts = right ? row.attempts : row.attempts + 1;
    await tx
      .update(emailCodes)
      .set({
        attempts,
        usedAt: right || attempts >= MAX_WRONG ? new Date().toISOString() : null,
      })
      .where(eq(emailCodes.id, row.id));
    return right;
  });
}
