/** Deleting an account also deletes its customer at RevenueCat (plan section 8). */
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { buildApp } from '../src/app';
import { createCustomerRemover } from '../src/billing';
import { hashPassword, signAccessToken } from '../src/auth/secrets';
import { loadConfig } from '../src/config';
import { first } from '../src/db/client';
import * as schema from '../src/db/schema';
import { openTestDb } from './db';

const env = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://u:p@localhost/x',
  JWT_SECRET: 'a-test-secret-of-at-least-32-characters',
};
const config = loadConfig(env);
const password = 'a long enough password';

let database: Awaited<ReturnType<typeof openTestDb>>;
beforeAll(async () => {
  database = await openTestDb();
});
afterAll(() => database.close());
afterEach(() => vi.unstubAllGlobals());

async function signedUp(n: number) {
  const user = first(
    await database.db
      .insert(schema.users)
      .values({
        email: `customer${n}@example.com`,
        passwordHash: await hashPassword(password),
        name: 'x',
        emailVerifiedAt: new Date().toISOString(),
      })
      .returning(),
  );
  const authorization = `Bearer ${await signAccessToken(config.JWT_SECRET, user.id)}`;
  return { id: user.id, headers: { authorization } };
}

describe('deleting an account', () => {
  it('removes the customer first, under the account’s ID', async () => {
    const removeCustomer = vi.fn(async (_id: string) => {});
    const app = await buildApp({ config, db: database.db, logger: false, removeCustomer });
    const who = await signedUp(1);
    const res = await app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers: who.headers,
      payload: { password },
    });
    expect(res.statusCode).toBe(204);
    expect(removeCustomer).toHaveBeenCalledWith(who.id);
  });

  it('keeps the account when RevenueCat fails, so it can be tried again', async () => {
    const removeCustomer = vi
      .fn<(id: string) => Promise<void>>()
      .mockRejectedValueOnce(new Error('RevenueCat answered 500'));
    const app = await buildApp({ config, db: database.db, logger: false, removeCustomer });
    const who = await signedUp(2);
    const request = () =>
      app.inject({ method: 'DELETE', url: '/v1/me', headers: who.headers, payload: { password } });
    expect((await request()).statusCode).toBe(500);
    const rows = () => database.db.select().from(schema.users).where(eq(schema.users.id, who.id));
    expect(await rows()).toHaveLength(1);
    expect((await request()).statusCode).toBe(204);
    expect(await rows()).toHaveLength(0);
  });

  it('does not ask RevenueCat anything when the password is wrong', async () => {
    const removeCustomer = vi.fn(async (_id: string) => {});
    const app = await buildApp({ config, db: database.db, logger: false, removeCustomer });
    const who = await signedUp(3);
    const res = await app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers: who.headers,
      payload: { password: 'not the password' },
    });
    expect(res.statusCode).toBe(403);
    expect(removeCustomer).not.toHaveBeenCalled();
  });
});

describe('the RevenueCat call', () => {
  const remover = () =>
    createCustomerRemover(loadConfig({ ...env, REVENUECAT_SECRET_KEY: 'sk_test' }), () => {});

  it('deletes the subscriber with the secret key, encoding the ID', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await remover()('a/b');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.revenuecat.com/v1/subscribers/a%2Fb',
      expect.objectContaining({
        method: 'DELETE',
        headers: { authorization: 'Bearer sk_test' },
        // A stuck RevenueCat must not hold the request open for ever.
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it('treats an unknown customer as already gone', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 404 }));
    await expect(remover()('u')).resolves.toBeUndefined();
  });

  it('fails on anything else', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 401 }));
    await expect(remover()('u')).rejects.toThrow('RevenueCat answered 401');
  });

  it('does nothing without a key, for local work', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const lines: string[] = [];
    await createCustomerRemover(config, (l) => lines.push(l))('u');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(lines).toHaveLength(1);
  });
});
