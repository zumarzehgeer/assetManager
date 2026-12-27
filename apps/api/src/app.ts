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

import { createCustomerRemover, type RemoveCustomer } from './billing';
import { createLimiter } from './auth/limits';
import type { Config } from './config';
import type { Db } from './db/client';
import { ApiFailure } from './errors';
import { forLog } from './log';
import type { ReportError } from './monitoring';
import { createMailer, type SendEmail } from './mailer';
import { accountRoutes } from './routes/account';
import { authRoutes } from './routes/auth';
import { statusRoutes } from './routes/status';
import { syncRoutes } from './routes/sync';
import { webRoutes } from './routes/web';

/** A sync push of 500 rows is well under this (plan section 8). */
export const BODY_LIMIT = 1024 * 1024;

export async function buildApp({
  config,
  db,
  logger = true,
  sendEmail,
  removeCustomer,
  reportError,
}: {
  config: Config;
  db: Db;
  logger?: FastifyServerOptions['logger'];
  /** Tests pass their own, to read the codes. */
  sendEmail?: SendEmail;
  /** Tests pass their own, so nothing is sent to RevenueCat. */
  removeCustomer?: RemoveCustomer;
  /** Where a failure the server could not handle goes, besides the log. */
  reportError?: ReportError;
}) {
  const app = fastify({
    logger,
    bodyLimit: BODY_LIMIT,
    // `hop` counts back from the server, so only that many proxies are believed.
    trustProxy: (_address, hop) => hop < config.TRUST_PROXY_HOPS,
  }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.decorateRequest('userId', '');
  app.decorateRequest('emailVerified', false);

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const answer = (status: number, body: ApiError) => reply.code(status).send(body);
    if (error instanceof ApiFailure) {
      if (error.retryAfter) reply.header('retry-after', error.retryAfter);
      return answer(error.status, { code: error.code, message: error.message });
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      return answer(400, { code: 'invalid_request', message: error.message });
    }
    // Fastify's own refusals (too large, not JSON) say what was wrong with the request.
    const status = error.statusCode ?? 500;
    if (status < 500) return answer(status, { code: 'invalid_request', message: error.message });
    // Anything else may mention tables or values, so it goes to the log only.
    request.log.error(forLog(error), 'request failed');
    reportError?.(error);
    return answer(500, { code: 'server_error', message: 'Something went wrong.' });
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ code: 'not_found', message: 'No such address.' } satisfies ApiError),
  );

  if (config.NODE_ENV !== 'production') {
    await app.register(swagger, {
      openapi: {
        info: { title: 'Asset Manager API', version: API_VERSION },
        components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
      },
      transform: jsonSchemaTransform,
    });
    await app.register(swaggerUi, { routePrefix: '/docs' });
  }

  const prefix = `/${API_VERSION}`;
  const send = sendEmail ?? createMailer(config, (line) => app.log.info(line));
  const accounts = {
    db,
    config,
    limiter: createLimiter(),
    send,
    reportError,
    removeCustomer: removeCustomer ?? createCustomerRemover(config, (line) => app.log.info(line)),
  };
  await app.register(webRoutes, { config });
  await app.register(statusRoutes, { prefix, db, config });
  await app.register(authRoutes, { prefix: `${prefix}/auth`, ...accounts });
  await app.register(accountRoutes, { prefix, ...accounts });
  await app.register(syncRoutes, { prefix: `${prefix}/sync`, ...accounts });
  return app;
}
