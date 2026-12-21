/**
 * Talks to the server: keeps the tokens fresh and turns every failure into one kind of error.
 * The access token lives in memory; where the refresh token is kept is the caller's choice.
 */
import {
  apiErrorSchema,
  pullResponseSchema,
  pushResponseSchema,
  tokensSchema,
  type ApiError,
  type PushRequest,
  type Session,
} from '@asset-manager/contracts';

/** What is kept between app starts. */
export interface SavedSession {
  userId: string;
  refreshToken: string;
}

export interface TokenStore {
  read: () => Promise<SavedSession | null>;
  /** Null forgets it. */
  write: (session: SavedSession | null) => Promise<void>;
}

/** What signing in or up answers. */
export type NewSession = Pick<Session, 'accessToken' | 'refreshToken'> & { user: { id: string } };

/** `superseded`: someone signed in or out while this was on its way. */
export type FailureCode = ApiError['code'] | 'offline' | 'superseded';

export class ApiRequestError extends Error {
  constructor(
    readonly code: FailureCode,
    message: string,
  ) {
    super(message);
  }
}

/** Worth trying again later without the person doing anything. */
export const isTemporary = (error: unknown) =>
  error instanceof ApiRequestError &&
  ['offline', 'server_error', 'rate_limited'].includes(error.code);

const TIMEOUT_MS = 30_000;

interface Schema<T> {
  parse: (value: unknown) => T;
}

export function createApiClient({
  baseUrl,
  tokens,
  fetch: send = fetch,
}: {
  /** Such as "https://api.example.com/v1". */
  baseUrl: string;
  tokens: TokenStore;
  fetch?: typeof fetch;
}) {
  let access: string | null = null;
  /** Goes up with each sign-in and sign-out; answers from before are thrown away. */
  let generation = 0;
  let refreshing: Promise<void> | null = null;
  /** Writes to the store happen in the order they were asked for. */
  let saving: Promise<void> = Promise.resolve();

  const save = (session: SavedSession | null) => {
    saving = saving.then(
      () => tokens.write(session),
      () => tokens.write(session),
    );
    return saving;
  };
  const saved = async () => {
    await saving;
    return tokens.read();
  };
  const current = (mine: number) => {
    if (mine !== generation) {
      throw new ApiRequestError('superseded', 'You signed in or out meanwhile.');
    }
  };

  async function call(method: string, path: string, body?: unknown, token?: string | null) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
    try {
      const response = await send(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(body !== undefined && { 'content-type': 'application/json' }),
          ...(token && { authorization: `Bearer ${token}` }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: stop.signal,
      });
      const text = await response.text();
      return { status: response.status, text };
    } catch {
      throw new ApiRequestError('offline', 'The server could not be reached.');
    } finally {
      clearTimeout(timer);
    }
  }

  function read<T>({ status, text }: { status: number; text: string }, schema?: Schema<T>): T {
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
      if (status >= 200 && status < 300) return schema ? schema.parse(body) : (undefined as T);
    } catch {
      // A captive portal or a proxy answering in the server's place.
      throw new ApiRequestError('server_error', 'The server sent something unexpected.');
    }
    const failure = apiErrorSchema.safeParse(body);
    if (failure.success) throw new ApiRequestError(failure.data.code, failure.data.message);
    throw new ApiRequestError('server_error', `The server answered ${status}.`);
  }

  async function setSession(session: NewSession | null) {
    generation += 1;
    refreshing = null;
    access = null;
    const mine = generation;
    await save(session && { userId: session.user.id, refreshToken: session.refreshToken });
    if (mine === generation) access = session?.accessToken ?? null;
  }

  /** One at a time: two refreshes at once would look like a stolen token to the server. */
  function refresh(mine: number): Promise<void> {
    if (refreshing) return refreshing;
    const started: Promise<void> = (async () => {
      const session = await saved();
      current(mine);
      if (!session) throw new ApiRequestError('session_expired', 'Please sign in again.');
      const answer = await call('POST', '/auth/refresh', { refreshToken: session.refreshToken });
      const fresh = read(answer, tokensSchema);
      current(mine);
      // Stored before it is used: losing it would sign the person out.
      await save({ userId: session.userId, refreshToken: fresh.refreshToken });
      current(mine);
      access = fresh.accessToken;
    })().finally(() => {
      if (refreshing === started) refreshing = null;
    });
    refreshing = started;
    return started;
  }

  /** A request that needs you to be signed in; `as` refuses to send it as anyone else. */
  async function request<T>(
    method: string,
    path: string,
    { schema, body, as }: { schema?: Schema<T>; body?: unknown; as?: string } = {},
  ): Promise<T> {
    const mine = generation;
    const attempt = () => {
      current(mine);
      return call(method, path, body, access);
    };
    try {
      if (as && (await saved())?.userId !== as) {
        throw new ApiRequestError('superseded', 'Another account is signed in.');
      }
      if (!access) await refresh(mine);
      const used = access;
      try {
        return read(await attempt(), schema);
      } catch (error) {
        if (!(error instanceof ApiRequestError) || error.code !== 'session_expired') throw error;
        // The access token ran out. Another request may already have replaced it.
        if (access === used) await refresh(mine);
        return read(await attempt(), schema);
      }
    } catch (error) {
      // What happens to an old session says nothing about the new one.
      current(mine);
      // A deleted account keeps its token, so the server goes on saying so until the person
      // has chosen what to do with their data (F34).
      if (error instanceof ApiRequestError && error.code === 'session_expired') {
        access = null;
        await save(null);
      }
      throw error;
    }
  }

  return {
    setSession,
    request,
    userId: async () => (await saved())?.userId ?? null,
    push: async (rows: PushRequest['rows'], userId: string) =>
      (
        await request('POST', '/sync/push', {
          schema: pushResponseSchema,
          body: { rows },
          as: userId,
        })
      ).results,
    pull: (since: number, full: boolean, userId: string) =>
      request('GET', `/sync/pull?since=${since}${full ? '&full=true' : ''}`, {
        schema: pullResponseSchema,
        as: userId,
      }),
  };
}
