/**
 * The guard for signed-in routes. It is the only source of `request.userId`: every query is
 * scoped by it, never by anything in the request body (plan section 8).
 */
import type { FastifyRequest } from 'fastify';

import type { Db } from '../db/client';
import { sessionExpired } from '../errors';
import { findUser } from './account';
import { readAccessToken } from './secrets';

declare module 'fastify' {
  interface FastifyRequest {
    userId: string;
  }
}

/** Marks a route as needing a token in the API docs. */
export const signedIn = [{ bearer: [] }];

export const requireUser = (db: Db, secret: string) => async (request: FastifyRequest) => {
  const token = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
  const userId = token ? await readAccessToken(secret, token) : null;
  if (!userId) throw sessionExpired();
  await findUser(db, userId);
  request.userId = userId;
};
