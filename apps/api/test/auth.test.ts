import { apiErrorSchema, sessionSchema, tokensSchema, userSchema } from '@asset-manager/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildApp } from '../src/app';
import { removeOldCodes } from '../src/auth/codes';
import { createRefreshToken, removeOldTokens } from '../src/auth/sessions';
import { loadConfig } from '../src/config';
import { first } from '../src/db/client';
import * as schema from '../src/db/schema';
import type { Email } from '../src/mailer';
import { openTestDb } from './db';

const config = loadConfig({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://u:p@localhost/x',
  JWT_SECRET: 'a-test-secret-of-at-least-32-characters',
});
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let database: Awaited<ReturnType<typeof openTestDb>>;
beforeAll(async () => {
  database = await openTestDb();
});
afterAll(() => database.close());

let app: Awaited<ReturnType<typeof buildApp>>;
let mail: Email[];
let people = 0;
beforeEach(async () => {
  // Only the clock is faked, so it can be moved without stalling the database.
  vi.useFakeTimers({ toFake: ['Date'] });
  mail = [];
  app = await buildApp({
    config,
    db: database.db,
    logger: false,
    sendEmail: async (email) => void mail.push(email),
  });
});
afterEach(() => vi.useRealTimers());
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);

const newEmail = () => `person${++people}@example.com`;
const password = 'correct horse';

const call = (
  method: 'GET' | 'POST' | 'DELETE',
  url: string,
  payload?: object,
  accessToken?: string,
) =>
  app.inject({
    method,
    url: `/v1${url}`,
    payload,
    headers: accessToken ? { authorization: `Bearer ${accessToken}` } : {},
  });
const post = (url: string, payload?: object, accessToken?: string) =>
  call('POST', url, payload, accessToken);
const codeOf = (response: Awaited<ReturnType<typeof call>>) =>
  apiErrorSchema.parse(response.json()).code;
const lastMail = () => first(mail.slice(-1));
const sentCode = () => lastMail().text.slice(0, 6);
/** Six digits that are certainly not the ones sent. */
const wrongCode = () => String((Number(sentCode()) + 1) % 1_000_000).padStart(6, '0');

async function signUp(email = newEmail(), verified = false) {
  const response = await post('/auth/signup', { email, password, name: 'Sam' });
  expect(response.statusCode).toBe(201);
  const made = sessionSchema.parse(response.json());
  if (verified) {
    const answer = await post('/auth/verify-email', { code: sentCode() }, made.accessToken);
    expect(answer.statusCode).toBe(204);
  }
  return made;
}
const logIn = (email: string, pass = password) => post('/auth/login', { email, password: pass });
const refresh = (refreshToken: string) => post('/auth/refresh', { refreshToken });
const refreshed = async (refreshToken: string) => {
  const response = await refresh(refreshToken);
  expect(response.statusCode).toBe(200);
  return tokensSchema.parse(response.json()).refreshToken;
};
const me = async (accessToken: string) =>
  userSchema.parse((await call('GET', '/me', undefined, accessToken)).json());

describe('signing up', () => {
  it('makes an account that confirms its email with the code sent there', async () => {
    const email = newEmail();
    const { accessToken, user } = await signUp(`  ${email.toUpperCase()} `);
    expect(user).toMatchObject({ email, emailVerified: false });
    expect(lastMail().to).toBe(email);
    expect((await post('/auth/verify-email', { code: sentCode() }, accessToken)).statusCode).toBe(
      204,
    );
    expect(await me(accessToken)).toMatchObject({ emailVerified: true });
  });

  it('keeps neither the password, the code nor the token as written', async () => {
    const { refreshToken, user } = await signUp();
    const row = first(
      await database.db.select().from(schema.users).where(eq(schema.users.id, user.id)),
    );
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    const code = first(
      await database.db
        .select()
        .from(schema.emailCodes)
        .where(eq(schema.emailCodes.userId, user.id)),
    );
    expect(code.codeHash).not.toContain(sentCode());
    const token = first(
      await database.db
        .select()
        .from(schema.refreshTokens)
        .where(eq(schema.refreshTokens.userId, user.id)),
    );
    expect(token.tokenHash).not.toBe(refreshToken);
  });

  it('refuses a confirmed address, and replaces one that was never confirmed', async () => {
    const { user } = await signUp(newEmail(), true);
    const taken = await post('/auth/signup', { email: user.email, password, name: 'Other' });
    expect([taken.statusCode, codeOf(taken)]).toEqual([409, 'email_taken']);

    const squatter = await signUp();
    const owner = await signUp(squatter.user.email);
    expect(owner.user.id).not.toBe(squatter.user.id);
    const old = await call('GET', '/me', undefined, squatter.accessToken);
    expect(codeOf(old)).toBe('account_deleted');
  });

  it('refuses a short password', async () => {
    const response = await post('/auth/signup', {
      email: newEmail(),
      password: 'seven77',
      name: 'Sam',
    });
    expect([response.statusCode, codeOf(response)]).toEqual([400, 'invalid_request']);
  });

  it('cancels a code after five wrong tries, and a new one works', async () => {
    const { accessToken } = await signUp();
    const right = sentCode();
    for (let i = 0; i < 5; i++) {
      const wrong = await post('/auth/verify-email', { code: wrongCode() }, accessToken);
      expect(codeOf(wrong)).toBe('invalid_code');
    }
    expect(codeOf(await post('/auth/verify-email', { code: right }, accessToken))).toBe(
      'invalid_code',
    );
    await post('/auth/verify-email/resend', undefined, accessToken);
    expect((await post('/auth/verify-email', { code: sentCode() }, accessToken)).statusCode).toBe(
      204,
    );
  });

  it('lets a code work for 15 minutes', async () => {
    const { accessToken } = await signUp();
    later(16 * MINUTE);
    // The access token has run out too, so sign in again.
    const fresh = await logIn(lastMail().to);
    const token = sessionSchema.parse(fresh.json()).accessToken;
    expect(accessToken).not.toBe(token);
    const late = await post('/auth/verify-email', { code: sentCode() }, token);
    expect(codeOf(late)).toBe('invalid_code');
  });

  it('sends only three codes an hour to one address', async () => {
    const { accessToken } = await signUp();
    const resend = () => post('/auth/verify-email/resend', undefined, accessToken);
    for (let i = 0; i < 2; i++) expect((await resend()).statusCode).toBe(204);
    const fourth = await resend();
    expect([fourth.statusCode, codeOf(fourth)]).toEqual([429, 'rate_limited']);
    expect(Number(fourth.headers['retry-after'])).toBeGreaterThan(0);
  });
});

describe('signing in', () => {
  it('gives the same answer for a wrong password and an unknown address', async () => {
    const { user } = await signUp();
    const wrong = await logIn(user.email, 'not it at all');
    const unknown = await logIn(newEmail());
    expect(wrong.json()).toEqual(unknown.json());
    expect([wrong.statusCode, codeOf(wrong)]).toEqual([401, 'invalid_credentials']);
    expect((await logIn(user.email)).statusCode).toBe(200);
  });

  it('stops after five wrong passwords, for a quarter of an hour', async () => {
    const { user } = await signUp();
    // Right ones don't count.
    for (let i = 0; i < 6; i++) expect((await logIn(user.email)).statusCode).toBe(200);
    for (let i = 0; i < 5; i++) await logIn(user.email, 'guess again');
    expect((await logIn(user.email)).statusCode).toBe(429);
    later(16 * MINUTE);
    expect((await logIn(user.email)).statusCode).toBe(200);
  });

  it('counts guesses sent at the same moment', async () => {
    const { user } = await signUp();
    const answers = await Promise.all(
      Array.from({ length: 8 }, () => logIn(user.email, 'guess again')),
    );
    expect(answers.filter((a) => a.statusCode === 401)).toHaveLength(5);
  });
});

describe('staying signed in', () => {
  it('replaces the refresh token on every use', async () => {
    const { refreshToken } = await signUp();
    const second = await refreshed(refreshToken);
    expect(second).not.toBe(refreshToken);
    await refreshed(second);
  });

  it('forgives one lost answer within a minute', async () => {
    const { refreshToken } = await signUp();
    // The answer to this one never arrives, so the app asks again with what it has.
    await refreshed(refreshToken);
    later(30_000);
    await refreshed(await refreshed(refreshToken));
  });

  it('ends every descendant when a replaced token comes back late', async () => {
    const { refreshToken } = await signUp();
    const second = await refreshed(refreshToken);
    const third = await refreshed(second);
    later(2 * MINUTE);
    expect(codeOf(await refresh(refreshToken))).toBe('session_expired');
    expect(codeOf(await refresh(third))).toBe('session_expired');
  });

  it('ends them too on a second reuse, or once the replacement has been used', async () => {
    const twice = await signUp();
    await refreshed(twice.refreshToken);
    const again = await refreshed(twice.refreshToken);
    expect(codeOf(await refresh(twice.refreshToken))).toBe('session_expired');
    expect(codeOf(await refresh(again))).toBe('session_expired');

    const used = await signUp();
    const next = await refreshed(await refreshed(used.refreshToken));
    expect(codeOf(await refresh(used.refreshToken))).toBe('session_expired');
    expect(codeOf(await refresh(next))).toBe('session_expired');
  });

  it('expires after 30 days, and at logout', async () => {
    const idle = await signUp();
    const out = await signUp();
    expect((await post('/auth/logout', { refreshToken: out.refreshToken })).statusCode).toBe(204);
    expect(codeOf(await refresh(out.refreshToken))).toBe('session_expired');
    later(31 * DAY);
    expect(codeOf(await refresh(idle.refreshToken))).toBe('session_expired');
  });

  it('turns away a missing, forged or old access token', async () => {
    const { accessToken } = await signUp();
    const get = (token?: string) => call('GET', '/me', undefined, token);
    const forged = `${accessToken.slice(0, -4)}AAAA`;
    for (const response of [await get(), await get(forged)]) {
      expect([response.statusCode, codeOf(response)]).toEqual([401, 'session_expired']);
    }
    later(16 * MINUTE);
    expect(codeOf(await get(accessToken))).toBe('session_expired');
  });
});

describe('changing and resetting a password', () => {
  it('signs out every other device', async () => {
    const here = await signUp();
    const there = sessionSchema.parse((await logIn(here.user.email)).json());
    const wrong = await post(
      '/auth/change-password',
      { currentPassword: 'nope', newPassword: 'battery staple' },
      here.accessToken,
    );
    expect([wrong.statusCode, codeOf(wrong)]).toEqual([403, 'invalid_credentials']);
    const changed = await post(
      '/auth/change-password',
      { currentPassword: password, newPassword: 'battery staple' },
      here.accessToken,
    );
    await refreshed(tokensSchema.parse(changed.json()).refreshToken);
    expect(codeOf(await refresh(there.refreshToken))).toBe('session_expired');
    expect(codeOf(await refresh(here.refreshToken))).toBe('session_expired');
    expect((await logIn(here.user.email, 'battery staple')).statusCode).toBe(200);
  });

  it('clears out tokens and codes that ran out long ago, and keeps the rest', async () => {
    const { user, refreshToken } = await signUp();
    const old = await createRefreshToken(database.db, user.id);
    const longAgo = new Date(Date.now() - 61 * 24 * 60 * 60 * 1000).toISOString();
    await database.db
      .update(schema.refreshTokens)
      .set({ expiresAt: longAgo })
      .where(eq(schema.refreshTokens.id, old.id));
    const mine = () =>
      database.db.select().from(schema.emailCodes).where(eq(schema.emailCodes.userId, user.id));
    await removeOldTokens(database.db);
    await removeOldCodes(database.db);
    expect(await mine()).toHaveLength(1);
    const left = await database.db
      .select()
      .from(schema.refreshTokens)
      .where(eq(schema.refreshTokens.userId, user.id));
    expect(left.map((row) => row.id)).not.toContain(old.id);
    expect((await refresh(refreshToken)).statusCode).toBe(200);

    await database.db
      .update(schema.emailCodes)
      .set({ expiresAt: longAgo })
      .where(eq(schema.emailCodes.userId, user.id));
    await removeOldCodes(database.db);
    expect(await mine()).toHaveLength(0);
  });

  it('resets with the emailed code, once', async () => {
    const before = await signUp(newEmail(), true);
    const { email } = before.user;
    for (let i = 0; i < 5; i++) await logIn(email, 'forgotten');
    expect((await post('/auth/password-reset/request', { email })).statusCode).toBe(204);
    const code = sentCode();
    const confirm = (value: string) =>
      post('/auth/password-reset/confirm', { email, code: value, newPassword: 'battery staple' });
    expect(codeOf(await confirm(wrongCode()))).toBe('invalid_code');
    expect((await confirm(code)).statusCode).toBe(204);
    expect(codeOf(await confirm(code))).toBe('invalid_code');
    expect(codeOf(await refresh(before.refreshToken))).toBe('session_expired');
    expect((await logIn(email, 'battery staple')).statusCode).toBe(200);
  });

  it('sends nothing to an unknown or unconfirmed address, and answers the same', async () => {
    const { user } = await signUp();
    mail.length = 0;
    for (const email of [user.email, newEmail()]) {
      expect((await post('/auth/password-reset/request', { email })).statusCode).toBe(204);
    }
    expect(mail).toEqual([]);
  });
});

describe('your account', () => {
  it('shows each person only their own, whatever the request says', async () => {
    const alice = await signUp();
    const bob = await signUp();
    const answer = await app.inject({
      url: `/v1/me?userId=${alice.user.id}`,
      headers: { authorization: `Bearer ${bob.accessToken}` },
    });
    expect(answer.json()).toMatchObject({ id: bob.user.id });
  });

  it('is deleted with the password, taking only its own rows', async () => {
    const alice = await signUp();
    const bob = await signUp();
    const remove = (payload: object) => call('DELETE', '/me', payload, bob.accessToken);
    expect(codeOf(await remove({ password: 'nope' }))).toBe('invalid_credentials');
    expect((await remove({ password, userId: alice.user.id })).statusCode).toBe(204);

    expect(await me(alice.accessToken)).toMatchObject({ id: alice.user.id });
    const left = await database.db
      .select()
      .from(schema.refreshTokens)
      .where(eq(schema.refreshTokens.userId, bob.user.id));
    expect(left).toEqual([]);
    // Bob's other devices are told what happened, not just asked to sign in (F34, F46).
    expect(codeOf(await call('GET', '/me', undefined, bob.accessToken))).toBe('account_deleted');
    expect(codeOf(await refresh(bob.refreshToken))).toBe('account_deleted');
  });
});

describe('found in review', () => {
  it('leaves no stolen token alive once the owner comes back', async () => {
    const { refreshToken } = await signUp();
    const owners = await refreshed(refreshToken);
    const thiefs = await refreshed(refreshToken);
    expect(codeOf(await refresh(owners))).toBe('session_expired');
    expect(codeOf(await refresh(thiefs))).toBe('session_expired');
  });

  it('keeps one live code however many are asked for at once', async () => {
    const { accessToken, user } = await signUp();
    const resend = () => post('/auth/verify-email/resend', undefined, accessToken);
    await Promise.all([resend(), resend()]);
    const rows = await database.db
      .select()
      .from(schema.emailCodes)
      .where(eq(schema.emailCodes.userId, user.id));
    expect(rows.filter((row) => row.usedAt === null)).toHaveLength(1);
  });

  it('does not let one locked address use up everyone else’s sign-ins', async () => {
    const locked = await signUp();
    const other = await signUp();
    for (let i = 0; i < 101; i++) await logIn(locked.user.email, 'guess again');
    expect((await logIn(other.user.email)).statusCode).toBe(200);
  });

  it('lets a reset win over a password change made at the same time', async () => {
    const before = await signUp(newEmail(), true);
    const { email } = before.user;
    await post('/auth/password-reset/request', { email });
    const [reset, change] = await Promise.all([
      post('/auth/password-reset/confirm', { email, code: sentCode(), newPassword: 'from reset' }),
      post(
        '/auth/change-password',
        { currentPassword: password, newPassword: 'from change' },
        before.accessToken,
      ),
    ]);
    expect(reset.statusCode).toBe(204);
    expect((await logIn(email, 'from reset')).statusCode).toBe(200);
    if (change.statusCode === 200) {
      const { refreshToken } = tokensSchema.parse(change.json());
      expect(codeOf(await refresh(refreshToken))).toBe('session_expired');
    }
  });

  it('limits how often a reset code can be tried from one address', async () => {
    const guess = () =>
      post('/auth/password-reset/confirm', {
        email: 'nobody@example.com',
        code: '000000',
        newPassword: 'whatever it is',
      });
    for (let i = 0; i < 100; i++) expect((await guess()).statusCode).toBe(400);
    expect((await guess()).statusCode).toBe(429);
  });

  it('lets one address ask for 100 emails an hour', async () => {
    const ask = () => post('/auth/password-reset/request', { email: newEmail() });
    for (let i = 0; i < 100; i++) expect((await ask()).statusCode).toBe(204);
    expect((await ask()).statusCode).toBe(429);
  });
});

describe('found in the second review', () => {
  // Only a real Postgres runs the two at once; the embedded one takes them in turn.
  it('never leaves two tokens working, however two refreshes overlap', async () => {
    for (let i = 0; i < 20; i++) {
      const { refreshToken, user } = await signUp();
      const next = await refreshed(refreshToken);
      await Promise.all([refresh(next), refresh(refreshToken)]);
      const rows = await database.db
        .select()
        .from(schema.refreshTokens)
        .where(eq(schema.refreshTokens.userId, user.id));
      const working = rows.filter((row) => !row.rotatedAt && !row.revokedAt);
      expect(working.length).toBeLessThanOrEqual(1);
    }
  });

  it('still catches a reused token after it has expired', async () => {
    const { refreshToken } = await signUp();
    const thiefs = await refreshed(refreshToken);
    later(20 * DAY);
    const newer = await refreshed(thiefs);
    later(11 * DAY);
    expect(codeOf(await refresh(refreshToken))).toBe('session_expired');
    expect(codeOf(await refresh(newer))).toBe('session_expired');
  });
});
