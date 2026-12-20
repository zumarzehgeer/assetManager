/** The server, built from its settings and a database, so tests can give it their own. */
import { API_VERSION, type ApiError } from '@asset-manager/contracts';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';

import type { Config } from './config';
import type { Db } from './db/client';
import { statusRoutes } from './routes/status';

/** A sync push of 500 rows is well under this (plan section 8). */
export const BODY_LIMIT = 1024 * 1024;

export async function buildApp({
  config,
  db,
  logger = true,
}: {
  config: Config;
  db: Db;
  logger?: FastifyServerOptions['logger'];
}) {
  const app = fastify({ logger, bodyLimit: BODY_LIMIT }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const answer = (status: number, body: ApiError) => reply.code(status).send(body);
    if (hasZodFastifySchemaValidationErrors(error)) {
      return answer(400, { code: 'invalid_request', message: error.message });
    }
    // Fastify's own refusals (too large, not JSON) say what was wrong with the request.
    const status = error.statusCode ?? 500;
    if (status < 500) return answer(status, { code: 'invalid_request', message: error.message });
    // Anything else may mention tables or values, so it goes to the log only.
    request.log.error(error);
    return answer(500, { code: 'server_error', message: 'Something went wrong.' });
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ code: 'not_found', message: 'No such address.' } satisfies ApiError),
  );

  if (config.NODE_ENV !== 'production') {
    await app.register(swagger, {
      openapi: { info: { title: 'Asset Manager API', version: API_VERSION } },
      transform: jsonSchemaTransform,
    });
    await app.register(swaggerUi, { routePrefix: '/docs' });
  }

  await app.register(statusRoutes, { prefix: `/${API_VERSION}`, db, config });
  return app;
}
