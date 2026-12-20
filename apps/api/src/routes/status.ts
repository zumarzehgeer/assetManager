/** Is the server up, and which app versions does it still serve? No sign-in needed. */
import { healthSchema, configResponseSchema } from '@asset-manager/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import type { Config } from '../config';
import { ping, type Db } from '../db/client';
import { forLog } from '../log';

export const statusRoutes: FastifyPluginAsyncZod<{ db: Db; config: Config }> = async (
  app,
  { db, config },
) => {
  app.get(
    '/health',
    { schema: { response: { 200: healthSchema, 503: healthSchema } } },
    async (request, reply) => {
      try {
        await ping(db);
      } catch (error) {
        request.log.error(forLog(error), 'database unreachable');
        return reply.code(503).send({ status: 'unavailable' });
      }
      return { status: 'ok' as const };
    },
  );

  app.get('/config', { schema: { response: { 200: configResponseSchema } } }, async () => ({
    minAppVersion: config.MIN_APP_VERSION,
  }));
};
