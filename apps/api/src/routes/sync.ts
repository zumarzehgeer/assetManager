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
    async (request) => ({
      results: await pushRows(db, request.userId, request.body.rows, request.log, reportError),
    }),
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
    async (request) => pullRows(db, request.userId, request.query),
  );
};
