import { ApiRequestError, createApiClient, isTemporary, type SavedSession } from './api';

type Answer = [status: number, body?: unknown];

/** A server that answers from a script, and records what it was asked. */
function setup(answer: (path: string, token: string | undefined) => Answer | 'down') {
  let stored: SavedSession | null = { userId: 'me', refreshToken: 'refresh-1' };
  const asked: string[] = [];
  const api = createApiClient({
    baseUrl: 'http://server/v1',
    tokens: {
      read: async () => stored,
      write: async (token) => {
        stored = token;
      },
    },
    fetch: (async (url: string, init: RequestInit) => {
      const path = url.replace('http://server/v1', '');
      asked.push(path);
      const token = (init.headers as Record<string, string>).authorization?.slice(7);
      const result = answer(path, token);
      if (result === 'down') throw new TypeError('Network request failed');
      const [status, body] = result;
      const text = typeof body === 'string' ? body : JSON.stringify(body);
      return { status, text: async () => text ?? '' };
    }) as unknown as typeof fetch,
  });
  return { api, asked, stored: () => stored?.refreshToken ?? null };
}

const signedIn = (accessToken: string, refreshToken: string) => ({
  accessToken,
  refreshToken,
  user: { id: 'me' },
});
const tokens = { accessToken: 'access-2', refreshToken: 'refresh-2' };
const failure = (code: string): Answer => [401, { code, message: 'x' }];
const pushed: Answer = [200, { database: '00000000-0000-4000-a000-000000000001', results: [] }];

describe('the API client', () => {
  it('deletes the account with the password, as the signed-in person', async () => {
    let seen: { method?: string; body?: string } = {};
    const api = createApiClient({
      baseUrl: 'http://server/v1',
      tokens: { read: async () => ({ userId: 'me', refreshToken: 'r' }), write: async () => {} },
      fetch: (async (_url: string, init: RequestInit) => {
        seen = { method: init.method, body: init.body as string };
        return { status: 204, text: async () => '' };
      }) as unknown as typeof fetch,
    });
    await api.setSession(signedIn('access', 'r'));
    await api.deleteAccount('secret');
    expect(seen).toEqual({ method: 'DELETE', body: JSON.stringify({ password: 'secret' }) });
  });

  it('keeps the new tokens after a password change', async () => {
    const { api, stored } = setup(() => [200, tokens]);
    await api.setSession(signedIn('access', 'refresh-1'));
    await api.changePassword({ currentPassword: 'old', newPassword: 'a new password' });
    expect(stored()).toBe('refresh-2');
    expect(await api.userId()).toBe('me');
  });

  it('refreshes once, however many requests find the token expired', async () => {
    const { api, asked, stored } = setup((path, token) => {
      if (path === '/auth/refresh') return [200, tokens];
      return token === 'access-2' ? pushed : failure('session_expired');
    });
    await api.setSession(signedIn('old', 'refresh-1'));
    await Promise.all([api.push([], 'me'), api.push([], 'me')]);
    expect(asked.filter((path) => path === '/auth/refresh')).toHaveLength(1);
    expect(stored()).toBe('refresh-2');
  });

  it('forgets an expired session, and keeps one whose account was deleted', async () => {
    for (const [code, left] of [
      ['session_expired', null],
      ['account_deleted', 'refresh-1'],
    ] as const) {
      const { api, stored } = setup(() => failure(code));
      await expect(api.push([], 'me')).rejects.toMatchObject({ code });
      expect(stored()).toBe(left);
    }
  });

  it('throws away a refresh answered after someone signed out or in', async () => {
    for (const next of [null, signedIn('b-access', 'b-refresh')]) {
      let change: Promise<void> | undefined;
      const { api, asked, stored } = setup((path) => {
        if (path !== '/auth/refresh') return pushed;
        change = api.setSession(next);
        return [200, tokens];
      });
      await expect(api.push([], 'me')).rejects.toMatchObject({ code: 'superseded' });
      await change;
      expect(stored()).toBe(next?.refreshToken ?? null);
      // Nothing went out with the old session.
      expect(asked).toEqual(['/auth/refresh']);
    }
  });

  it('will not send one account’s rows while another is signed in', async () => {
    const { api, asked } = setup(() => pushed);
    await expect(api.push([], 'someone else')).rejects.toMatchObject({ code: 'superseded' });
    expect(asked).toEqual([]);
  });

  it('keeps the token when the server cannot be reached or is broken', async () => {
    for (const answer of ['down', [502, '<html>Bad gateway</html>']] as const) {
      const { api, stored } = setup(() => answer as Answer | 'down');
      const error = await api.push([], 'me').catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ApiRequestError);
      expect(isTemporary(error)).toBe(true);
      expect(stored()).toBe('refresh-1');
    }
  });

  it("signs in and out, and reads the server's oldest app version", async () => {
    const session = {
      ...tokens,
      user: {
        id: '11111111-1111-4111-8111-111111111111',
        email: 'a@b.co',
        name: 'A',
        emailVerified: true,
      },
    };
    const { api, asked, stored } = setup((path) => {
      if (path === '/auth/login') return [200, session];
      if (path === '/config') return [200, { minAppVersion: '1.2.0' }];
      return [204];
    });
    expect((await api.signIn({ email: 'a@b.co', password: 'pw' })).user.email).toBe('a@b.co');
    expect(await api.minAppVersion()).toBe('1.2.0');
    await api.signOut();
    expect(stored()).toBeNull();
    expect(asked).toContain('/auth/logout');
  });

  it('signs out here even when the server cannot be told', async () => {
    const { api, stored } = setup(() => 'down');
    await api.signOut();
    expect(stored()).toBeNull();
  });
});
