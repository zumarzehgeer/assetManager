/** Looking up, locking and re-checking the person a request is about. */
import type { User } from '@asset-manager/contracts';
import { eq } from 'drizzle-orm';

import type { Db } from '../db/client';
import { users } from '../db/schema';
import { accountDeleted, wrongPassword } from '../errors';
import { LIMITS, type Limiter } from './limits';
import { checkPassword } from './secrets';

export const toUser = (row: typeof users.$inferSelect): User => ({
  id: row.id,
  email: row.email,
  name: row.name,
  emailVerified: row.emailVerifiedAt !== null,
});

/** A valid token whose user is gone means the account was deleted (F34). */
export async function findUser(db: Db, userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw accountDeleted();
  return user;
}

/**
 * Locks a person's row to the end of the transaction, which makes work on their data take
 * turns. Take it before any other lock, so no two transactions wait on each other for ever.
 * `no key update`, to be alone: changing codes, tokens or the row itself. `share`, beside
 * others holding it: a sign-in, which only adds a token, and sync, which has its own lock.
 */
export async function lockUser(
  tx: Db,
  userId: string,
  strength: 'share' | 'no key update' = 'no key update',
) {
  const [user] = await tx
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .for(strength);
  return user;
}

/**
 * Asks for the password again before something that can't be left to whoever holds the phone.
 * Wrong tries are limited like sign-ins. 403, not 401: the person is still signed in.
 * Returns the hash it matched, so a later write can tell whether it has changed since.
 */
export async function checkOwnPassword(
  { db, limiter }: { db: Db; limiter: Limiter },
  userId: string,
  password: string,
) {
  const rule = LIMITS.ownPassword(userId);
  limiter.take(rule);
  const user = await findUser(db, userId);
  if (!(await checkPassword(user.passwordHash, password))) throw wrongPassword();
  limiter.giveBack(rule);
  return user.passwordHash;
}
