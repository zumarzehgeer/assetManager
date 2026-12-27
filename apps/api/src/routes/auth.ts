/** Signing up, in and out, and getting back in (under /v1/auth). */
import {
  changePasswordRequestSchema,
  loginRequestSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  refreshRequestSchema,
  sessionSchema,
  signupRequestSchema,
  tokensSchema,
  verifyEmailRequestSchema,
} from '@asset-manager/contracts';
import { and, eq } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { checkOwnPassword, findUser, lockUser, toUser } from '../auth/account';
import { consumeCode, issueCode } from '../auth/codes';
import { LIMITS } from '../auth/limits';
import { requireUser, signedIn } from '../auth/requireUser';
import { checkPassword, hashPassword, signAccessToken } from '../auth/secrets';
import { createRefreshToken, endSession, revokeAll, rotate } from '../auth/sessions';
import { first, type Db } from '../db/client';
import { users } from '../db/schema';
import type { AccountDeps } from '../deps';
import {
  accountDeleted,
  emailTaken,
  invalidCode,
  sessionExpired,
  wrongPassword,
  wrongSignIn,
} from '../errors';
import { resetEmail, verifyEmail, type Email } from '../mailer';

const done = z.null().describe('Done');

export const authRoutes: FastifyPluginAsyncZod<AccountDeps> = async (app, deps) => {
  const { db, config, limiter, send } = deps;
  const secret = config.JWT_SECRET;
  const signedInOnly = requireUser(db, secret);

  /**
   * Not waited for: a slow or failing mail service mustn't hold up the answer, and waiting
   * only for real accounts would show which addresses have one.
   */
  const deliver = (request: FastifyRequest, email: Email) => {
    void send(email).catch((error: unknown) => request.log.error(error, 'email not sent'));
  };

  const tokens = async (userId: string, refreshToken: string) => ({
    accessToken: await signAccessToken(secret, userId),
    refreshToken,
  });
  const session = async (userId: string, deviceName?: string, tx: Db = db) =>
    tokens(userId, (await createRefreshToken(tx, userId, deviceName)).token);

  const sendConfirmation = async (request: FastifyRequest, userId: string, email: string) => {
    const code = await issueCode(db, secret, userId, 'verify');
    deliver(request, verifyEmail(email, code));
  };

  const findByEmail = async (email: string) => {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  };

  app.post(
    '/signup',
    { schema: { body: signupRequestSchema, response: { 201: sessionSchema } } },
    async (request, reply) => {
      const { email, password, name, deviceName } = request.body;
      limiter.take(LIMITS.mailAddress(request.ip), LIMITS.confirmationCode(email));
      const passwordHash = await hashPassword(password);

      const user = await db
        .transaction(async (tx) => {
          const [before] = await tx
            .select()
            .from(users)
            .where(eq(users.email, email))
            .for('update');
          if (before?.emailVerifiedAt) throw emailTaken();
          // Nobody proved they own the address, so it isn't held against whoever does. The old
          // account goes entirely, along with any token for it; it could never sync.
          if (before) await tx.delete(users).where(eq(users.id, before.id));
          return first(await tx.insert(users).values({ email, passwordHash, name }).returning());
        })
        .catch((error: { cause?: { constraint?: string } }) => {
          // Two signups for one address at the same moment.
          throw error.cause?.constraint === 'users_email' ? emailTaken() : error;
        });

      await sendConfirmation(request, user.id, email);
      return reply.code(201).send({ ...(await session(user.id, deviceName)), user: toUser(user) });
    },
  );

  app.post(
    '/verify-email',
    {
      onRequest: signedInOnly,
      schema: { security: signedIn, body: verifyEmailRequestSchema, response: { 204: done } },
    },
    async (request, reply) => {
      // Together, so a failure in between doesn't use up the code. A wrong code must still be
      // counted, so this returns rather than throws.
      const right = await db.transaction(async (tx) => {
        const matched = await consumeCode(tx, secret, request.userId, 'verify', request.body.code);
        if (!matched) return false;
        await tx
          .update(users)
          .set({ emailVerifiedAt: new Date().toISOString() })
          .where(eq(users.id, request.userId));
        return true;
      });
      if (!right) throw invalidCode();
      return reply.code(204).send(null);
    },
  );

  app.post(
    '/verify-email/resend',
    { onRequest: signedInOnly, schema: { security: signedIn, response: { 204: done } } },
    async (request, reply) => {
      const user = await findUser(db, request.userId);
      if (!user.emailVerifiedAt) {
        limiter.take(LIMITS.mailAddress(request.ip), LIMITS.confirmationCode(user.email));
        await sendConfirmation(request, user.id, user.email);
      }
      return reply.code(204).send(null);
    },
  );

  app.post(
    '/login',
    { schema: { body: loginRequestSchema, response: { 200: sessionSchema } } },
    async (request) => {
      const { email, password, deviceName } = request.body;
      // Counted before the check, so tries made at once can't slip past; given back if right.
      const rules = [LIMITS.loginEmail(email), LIMITS.loginAddress(request.ip)];
      limiter.take(...rules);
      const user = await findByEmail(email);
      if (!(await checkPassword(user?.passwordHash, password)) || !user) {
        throw wrongSignIn();
      }
      limiter.giveBack(...rules);
      // The password may have been changed while it was being checked, which signs everyone
      // out: that must include this sign-in.
      const made = await db.transaction(async (tx) => {
        const current = await lockUser(tx, user.id, 'share');
        return current?.passwordHash === user.passwordHash
          ? session(user.id, deviceName, tx)
          : null;
      });
      if (!made) throw wrongSignIn();
      return { ...made, user: toUser(user) };
    },
  );

  app.post(
    '/refresh',
    { schema: { body: refreshRequestSchema, response: { 200: tokensSchema } } },
    async (request) => {
      const result = await rotate(db, request.body.refreshToken);
      if ('refused' in result) {
        throw result.refused === 'account_deleted' ? accountDeleted() : sessionExpired();
      }
      return tokens(result.userId, result.refreshToken);
    },
  );

  app.post(
    '/logout',
    { schema: { body: refreshRequestSchema, response: { 204: done } } },
    async (request, reply) => {
      await endSession(db, request.body.refreshToken);
      return reply.code(204).send(null);
    },
  );

  app.post(
    '/change-password',
    {
      onRequest: signedInOnly,
      schema: {
        security: signedIn,
        body: changePasswordRequestSchema,
        response: { 200: tokensSchema },
      },
    },
    async (request) => {
      const { currentPassword, newPassword, deviceName } = request.body;
      const checked = await checkOwnPassword(deps, request.userId, currentPassword);
      const passwordHash = await hashPassword(newPassword);
      const made = await db.transaction(async (tx) => {
        // Only over the password that was checked: a reset made meanwhile must stand.
        const changed = await tx
          .update(users)
          .set({ passwordHash })
          .where(and(eq(users.id, request.userId), eq(users.passwordHash, checked)))
          .returning({ id: users.id });
        if (changed.length === 0) return null;
        // Every other device is signed out; this one gets new tokens.
        await revokeAll(tx, request.userId);
        return session(request.userId, deviceName, tx);
      });
      if (!made) throw wrongPassword();
      return made;
    },
  );

  app.post(
    '/password-reset/request',
    { schema: { body: passwordResetRequestSchema, response: { 204: done } } },
    async (request, reply) => {
      const { email } = request.body;
      limiter.take(LIMITS.mailAddress(request.ip), LIMITS.resetCode(email));
      const user = await findByEmail(email);
      // Only to a confirmed address (F28), and the same answer whether or not there is one.
      if (user?.emailVerifiedAt) {
        deliver(request, resetEmail(email, await issueCode(db, secret, user.id, 'reset')));
      }
      return reply.code(204).send(null);
    },
  );

  app.post(
    '/password-reset/confirm',
    { schema: { body: passwordResetConfirmSchema, response: { 204: done } } },
    async (request, reply) => {
      const { email, code, newPassword } = request.body;
      limiter.take(LIMITS.resetTries(request.ip));
      const user = await findByEmail(email);
      // A wrong code must still be counted, so this returns rather than throws.
      const changed =
        user !== undefined &&
        (await db.transaction(async (tx) => {
          if (!(await consumeCode(tx, secret, user.id, 'reset', code))) return false;
          // Hashed only for a right code, so wrong guesses stay cheap to refuse.
          const passwordHash = await hashPassword(newPassword);
          await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
          await revokeAll(tx, user.id);
          return true;
        }));
      if (!changed) throw invalidCode();
      // Whoever forgot the password has probably used up their tries at signing in.
      limiter.clear(LIMITS.loginEmail(email));
      return reply.code(204).send(null);
    },
  );
};
