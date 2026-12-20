import { apiErrorSchema, configResponseSchema, healthSchema } from '@asset-manager/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { BODY_LIMIT, buildApp } from '../src/app';
import { loadConfig } from '../src/config';
import type { Db } from '../src/db/client';
import { users } from '../src/db/schema';
import { openTestDb } from './db';

const env = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://u:secret@localhost/x',
  JWT_SECRET: 'a-test-secret-of-at-least-32-characters',
};
const config = loadConfig({ ...env, MIN_APP_VERSION: '1.2.0' });

let database: Awaited<ReturnType<typeof openTestDb>>;
beforeAll(async () => {
  database = await openTestDb();
});
afterAll(() => database.close());

const build = (over: Partial<Parameters<typeof buildApp>[0]> = {}) =>
  buildApp({ config, db: database.db, logger: false, ...over });

describe('the server', () => {
  it('says it is healthy when the database answers', async () => {
    const response = await (await build()).inject('/v1/health');
    expect(response.statusCode).toBe(200);
    expect(healthSchema.parse(response.json())).toEqual({ status: 'ok' });
  });

  it('says it is unavailable, and nothing more, when the database does not', async () => {
    const db = { execute: () => Promise.reject(new Error('password wrong for u')) } as never as Db;
    const response = await (await build({ db })).inject('/v1/health');
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: 'unavailable' });
  });

  it('tells the app which versions it still serves', async () => {
    const response = await (await build()).inject('/v1/config');
    expect(configResponseSchema.parse(response.json())).toEqual({ minAppVersion: '1.2.0' });
  });

  it('keeps what went wrong inside it to itself', async () => {
    const app = await build();
    app.get('/boom', async () => {
      throw new Error('relation "users" does not exist');
    });
    const response = await app.inject('/boom');
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({ code: 'server_error', message: 'Something went wrong.' });
  });

  it('logs what the database objected to, and none of the values sent', async () => {
    const lines: string[] = [];
    const app = await build({ logger: { stream: { write: (line: string) => lines.push(line) } } });
    app.get('/bad-insert', async () => {
      await database.db
        .insert(users)
        .values({ email: 'Private@example.com', passwordHash: 'the-hash', name: 'Private name' });
    });
    expect((await app.inject('/bad-insert')).statusCode).toBe(500);
    const logged = lines.join('');
    expect(logged).toContain('users_email_lowercase');
    expect(logged).not.toMatch(/Private|the-hash/);
  });

  it('refuses input that does not fit, and bodies over 1 MB', async () => {
    const app = await build();
    app.post('/echo', { schema: { body: z.object({ n: z.int() }) } }, async (r) => r.body);
    const bad = await app.inject({ method: 'POST', url: '/echo', payload: { n: 'two' } });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toMatchObject({ code: 'invalid_request' });
    const huge = await app.inject({
      method: 'POST',
      url: '/echo',
      payload: { n: 1, pad: 'x'.repeat(BODY_LIMIT) },
    });
    expect(huge.statusCode).toBe(413);
  });

  it('answers an unknown address in the same shape', async () => {
    const response = await (await build()).inject('/v1/nothing');
    expect(response.statusCode).toBe(404);
    expect(apiErrorSchema.safeParse(response.json()).success).toBe(true);
    expect(response.json()).toMatchObject({ code: 'not_found' });
  });

  it('shows its documentation, except in production', async () => {
    const docs = await (await build()).inject('/docs/json');
    expect(Object.keys(docs.json().paths)).toEqual(
      expect.arrayContaining(['/v1/health', '/v1/config', '/v1/auth/signup', '/v1/me']),
    );
    const live = await build({ config: { ...config, NODE_ENV: 'production' } });
    expect((await live.inject('/docs/json')).statusCode).toBe(404);
  });

  it('believes only as many proxies as it is told about', async () => {
    const addressSeen = async (TRUST_PROXY_HOPS: number) => {
      const app = await build({ config: { ...config, TRUST_PROXY_HOPS } });
      app.get('/ip', async (request) => request.ip);
      const headers = { 'x-forwarded-for': '1.1.1.1, 2.2.2.2' };
      return (await app.inject({ url: '/ip', headers })).body;
    };
    expect(await addressSeen(0)).toBe('127.0.0.1');
    expect(await addressSeen(1)).toBe('2.2.2.2');
  });

  it('sends no permission for another website to call it', async () => {
    const response = await (
      await build()
    ).inject({ url: '/v1/config', headers: { origin: 'https://example.com' } });
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('settings', () => {
  it('names what is wrong without showing the value', () => {
    const load = () => loadConfig({ DATABASE_URL: 'mysql://u:hunter2@host/db', PORT: 'http' });
    expect(load).toThrow('DATABASE_URL, PORT, JWT_SECRET');
    expect(load).not.toThrow('hunter2');
  });

  it('will not run in production with the example secret or no way to send email', () => {
    const load = () =>
      loadConfig({
        ...env,
        NODE_ENV: 'production',
        JWT_SECRET: 'local_dev_only_change_me_0123456789',
      });
    expect(load).toThrow('JWT_SECRET, RESEND_API_KEY, EMAIL_FROM');
  });
});
