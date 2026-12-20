import { apiErrorSchema, configResponseSchema, healthSchema } from '@asset-manager/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { BODY_LIMIT, buildApp } from '../src/app';
import { loadConfig } from '../src/config';
import type { Db } from '../src/db/client';
import { openTestDb } from './db';

const env = { NODE_ENV: 'test', DATABASE_URL: 'postgres://u:secret@localhost/x' };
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
    expect(Object.keys(docs.json().paths)).toEqual(['/v1/health', '/v1/config']);
    const live = await build({ config: { ...config, NODE_ENV: 'production' } });
    expect((await live.inject('/docs/json')).statusCode).toBe(404);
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
    expect(load).toThrow('DATABASE_URL, PORT');
    expect(load).not.toThrow('hunter2');
  });
});
