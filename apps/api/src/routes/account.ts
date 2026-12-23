/** Your own account (GET and DELETE /v1/me). */
import { deleteAccountRequestSchema, userSchema } from '@asset-manager/contracts';
import { eq } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { checkOwnPassword, findUser, toUser } from '../auth/account';
import { requireUser, signedIn } from '../auth/requireUser';
import { users } from '../db/schema';
import type { AccountDeps } from '../deps';

export const accountRoutes: FastifyPluginAsyncZod<AccountDeps> = async (app, deps) => {
  const { db, config, removeCustomer } = deps;
  app.addHook('onRequest', requireUser(db, config.JWT_SECRET));

  app.get(
    '/me',
    { schema: { security: signedIn, response: { 200: userSchema } } },
    async (request) => toUser(await findUser(db, request.userId)),
  );

  app.delete(
    '/me',
    {
      schema: {
        security: signedIn,
        body: deleteAccountRequestSchema,
        response: { 204: z.null().describe('Deleted') },
      },
    },
    async (request, reply) => {
      await checkOwnPassword(deps, request.userId, request.body.password);
      // First, so a failure leaves the account in place and the person can try again.
      await removeCustomer(request.userId);
      // Every row of theirs goes with it, at once (ON DELETE CASCADE).
      await db.delete(users).where(eq(users.id, request.userId));
      return reply.code(204).send(null);
    },
  );
};
