/** Crash reports leave the server only when set up, and never with a person's details. */
import * as Sentry from '@sentry/node';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildApp } from '../src/app';
import { hashPassword, signAccessToken } from '../src/auth/secrets';
import { loadConfig } from '../src/config';
import { first } from '../src/db/client';
import { startMonitoring } from '../src/monitoring';
import * as schema from '../src/db/schema';
import { openTestDb } from './db';

vi.mock('@sentry/node', () => ({
  init: vi.fn(),
  captureException: vi.fn(),
  flush: vi.fn(async () => true),
}));

const env = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://u:p@localhost/x',
  JWT_SECRET: 'a-test-secret-of-at-least-32-characters',
};
const config = loadConfig(env);
const DSN = 'https://key@example.ingest.sentry.io/1';

beforeEach(() => vi.clearAllMocks());

describe('startMonitoring', () => {
  it('does nothing without a DSN', async () => {
    const { report, flush } = startMonitoring(config);
    report(new Error('x'));
    await flush();
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(Sentry.flush).not.toHaveBeenCalled();
  });

  it('starts without anything personal, and strips each report', () => {
    startMonitoring(loadConfig({ ...env, SENTRY_DSN: DSN }));
    const options = vi.mocked(Sentry.init).mock.calls[0]?.[0];
    expect(options).toMatchObject({
      dsn: DSN,
      tracesSampleRate: 0,
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
        databaseQueryData: false,
        stackFrameVariables: false,
      },
    });
    expect(options?.beforeBreadcrumb?.({ message: 'GET /v1/me?email=a@b.co' })).toBeNull();
    const sent = options?.beforeSend?.(
      { request: { headers: { authorization: 'Bearer x' } }, message: 'for a@b.co' } as never,
      {},
    );
    expect(sent).toEqual({ message: 'for [email]' });
  });

  it('treats a blank DSN as not set', () => {
    expect(loadConfig({ ...env, SENTRY_DSN: '' }).SENTRY_DSN).toBeUndefined();
  });

  it('never passes on the values a failed query carried', async () => {
    const { report, flush } = startMonitoring(loadConfig({ ...env, SENTRY_DSN: DSN }));
    const failed = new DrizzleQueryError('insert into users values ($1)', ['me@example.com'], {
      code: '23505',
      constraint: 'users_email_key',
      message: 'duplicate key',
    } as unknown as Error);
    report(failed);
    const sent = vi.mocked(Sentry.captureException).mock.calls[0]?.[0] as Error;
    expect(sent.message).toBe('Database error 23505 users_email_key');
    expect(JSON.stringify(sent)).not.toContain('me@example.com');
    await flush();
    expect(Sentry.flush).toHaveBeenCalledOnce();
  });
});

describe('the server', () => {
  let database: Awaited<ReturnType<typeof openTestDb>>;
  beforeAll(async () => {
    database = await openTestDb();
  });
  afterAll(() => database.close());

  async function signedUp(n: number) {
    const user = first(
      await database.db
        .insert(schema.users)
        .values({
          email: `monitor${n}@example.com`,
          passwordHash: await hashPassword('a long enough password'),
          name: 'x',
          emailVerifiedAt: new Date().toISOString(),
        })
        .returning(),
    );
    return { authorization: `Bearer ${await signAccessToken(config.JWT_SECRET, user.id)}` };
  }

  it('reports what it could not handle, and nothing a person did wrong', async () => {
    const reportError = vi.fn();
    const broken = new Error('RevenueCat answered 500');
    const app = await buildApp({
      config,
      db: database.db,
      logger: false,
      reportError,
      removeCustomer: async () => {
        throw broken;
      },
    });
    const headers = await signedUp(1);
    const wrong = await app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers,
      payload: { password: 'not the password' },
    });
    expect(wrong.statusCode).toBe(403);
    expect(reportError).not.toHaveBeenCalled();
    const failed = await app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers,
      payload: { password: 'a long enough password' },
    });
    expect(failed.statusCode).toBe(500);
    expect(reportError).toHaveBeenCalledExactlyOnceWith(broken);
    // The person is told nothing about why.
    expect(failed.json()).toEqual({ code: 'server_error', message: 'Something went wrong.' });
  });
});
