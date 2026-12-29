/** Push and pull (under /v1/sync). Every row is the signed-in person's own. */
import {
  pullQuerySchema,
  pullResponseSchema,
  pushRequestSchema,
  pushResponseSchema,
} from '@asset-manager/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { requireUser, signedIn } from '../auth/requireUser';
import type { AccountDeps } from '../deps';
import { checkDatabase } from '../db/identity';
import { emailNotVerified } from '../errors';
import { pullRows } from '../sync/pull';
import { pushRows } from '../sync/push';

export const syncRoutes: FastifyPluginAsyncZod<AccountDeps> = async (
  app,
  { db, config, reportError },
) => {
  app.addHook('onRequest', requireUser(db, config.JWT_SECRET));
  // Only a confirmed address may sync (F28).
  app.addHook('onRequest', async (request) => {
    if (!request.emailVerified) throw emailNotVerified();
  });

  app.post(
    '/push',
    {
      schema: {
        security: signedIn,
        body: pushRequestSchema,
        response: { 200: pushResponseSchema },
      },
    },
    async ({ userId, body, log }) => {
      const database = await checkDatabase(db, body.database);
      return { database, results: await pushRows(db, userId, body.rows, log, reportError) };
    },
  );

  app.get(
    '/pull',
    {
      schema: {
        security: signedIn,
        querystring: pullQuerySchema,
        response: { 200: pullResponseSchema },
      },
    },
    async ({ userId, query }) => {
      // Before anything else: `resync_required` would make the phone drop rows only it has.
      const database = await checkDatabase(db, query.database);
      return { database, ...(await pullRows(db, userId, query)) };
    },
  );
};
