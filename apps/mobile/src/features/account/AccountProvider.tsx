/**
 * Who is signed in and what the sync is doing. It owns the API client, the sync engine and the
 * schedule, and starts a sync when the app opens, comes back to the front, regains a
 * connection, or a change is made (plan section 7, point 1).
 */
import type { Session, SignupRequest, User } from '@asset-manager/contracts';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { getSyncCounts, getSyncEngine, onLocalChange } from '@/db';
import {
  ApiRequestError,
  createApiClient,
  createSyncScheduler,
  isOlderVersion,
  isTemporary,
  onReconnect,
} from '@/lib';

import {
  AccountContext,
  NONE,
  PhoneNotWipedError,
  type Account,
  type Entered,
  type Problem,
} from './account';
import { syncSettings } from './config';
import { deviceName } from './deviceName';
import { messageFor } from './messages';
import { secureTokenStore } from './tokenStore';

export function AccountProvider({
  children,
  value,
}: {
  children: ReactNode;
  /** For tests: stands in for the real thing. */
  value?: Account;
}) {
  if (value) return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
  if (!syncSettings.enabled) return <>{children}</>;
  return <SyncingAccount>{children}</SyncingAccount>;
}

const problemOf = (error: unknown): Problem | null => {
  const code = error instanceof ApiRequestError ? error.code : undefined;
  return code === 'session_expired'
    ? 'sign_in_again'
    : code === 'account_deleted'
      ? 'account_deleted'
      : null;
};

function SyncingAccount({ children }: { children: ReactNode }) {
  const api = useMemo(
    () => createApiClient({ baseUrl: syncSettings.apiUrl, tokens: secureTokenStore }),
    [],
  );
  const engine = useMemo(
    () => getSyncEngine({ userId: api.userId, push: api.push, pull: api.pull }),
    [api],
  );

  const [signedIn, setSignedIn] = useState<boolean>();
  const [userId, setUserId] = useState<string | null>(null);
  const [accountDeleted, setAccountDeleted] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  /** Whether the profile still has to be fetched, for the sync to ask again. */
  const profileMissing = useRef(true);
  const [syncing, setSyncing] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pulled, setPulled] = useState(false);
  const [counts, setCounts] = useState(NONE);
  const [updateRequired, setUpdateRequired] = useState(false);
  /**
   * A sign-in or sign-up that is waiting for the person to agree to remove the old account's
   * data. A sign-up is only sent to the server once they have, so giving up leaves no account.
   */
  const switching = useRef<{ session: Session } | { signUp: SignupRequest } | null>(null);
  /** Why the last sync failed, for a pull-to-refresh or Sync now to say so. */
  const failure = useRef<unknown>(null);
  /** While the account is being deleted: no syncing, and no "account deleted" prompt. */
  const deleting = useRef(false);
  const scheduler = useRef<ReturnType<typeof createSyncScheduler>>(null);

  const refreshCounts = useCallback(async () => {
    setCounts(await getSyncCounts());
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.me();
      // Someone may have signed out, or in as another person, meanwhile.
      if ((await api.userId()) !== me.id) return;
      profileMissing.current = false;
      setUser(me);
    } catch (failure) {
      // Offline: the profile can wait. A lapsed sign-in is told by the next sync.
      const found = problemOf(failure);
      if (found) setProblem(found);
    }
  }, [api]);

  // The saved sign-in, and whether this version of the app is still served.
  useEffect(() => {
    let live = true;
    api.userId().then(
      (id) => {
        if (!live) return;
        setUserId(id);
        setSignedIn(id !== null);
        if (id !== null) void refreshUser();
      },
      // Secure storage can't be read, as after a restore: carry on as if signed out.
      () => live && setSignedIn(false),
    );
    return () => {
      live = false;
    };
  }, [api, refreshUser]);

  // Whether this version of the app is still served: on opening, and again whenever the app
  // comes back to the front or a connection returns, so a phone that opened offline is told.
  useEffect(() => {
    let live = true;
    const check = () =>
      api.minAppVersion().then(
        (minimum) => {
          if (live && isOlderVersion(Constants.expoConfig?.version ?? '0.0.0', minimum)) {
            setUpdateRequired(true);
          }
        },
        () => {},
      );
    void check();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    const connection = NetInfo.addEventListener(onReconnect(() => void check()));
    return () => {
      live = false;
      appState.remove();
      connection();
    };
  }, [api]);

  // While signed in: sync on opening, on coming back to the front, on a connection, on change.
  useEffect(() => {
    if (!signedIn) return;
    const run = async () => {
      if (deleting.current) return;
      setSyncing(true);
      failure.current = null;
      try {
        if (await engine.sync()) {
          setPulled(true);
          setProblem(null);
          setError(null);
          // The first try may have been offline, or while the server was waking up.
          if (profileMissing.current) void refreshUser();
        } else if (scheduler.current === sync && (await api.userId()) === null) {
          // Nothing was synced because the sign-in is gone (an earlier answer cleared it).
          setProblem('sign_in_again');
        }
      } finally {
        setSyncing(false);
        void refreshCounts();
      }
    };
    const sync = createSyncScheduler({
      run,
      isTemporary,
      onError: (why) => {
        if (deleting.current) return;
        failure.current = why;
        const found = problemOf(why);
        if (found) setProblem(found);
        else setError(messageFor(why));
        // A confirmation is still owed: the profile says so.
        if (why instanceof ApiRequestError && why.code === 'email_not_verified') {
          void refreshUser();
        }
      },
    });
    scheduler.current = sync;
    void sync.now();
    const stopChanges = onLocalChange(() => {
      sync.changed();
      void refreshCounts();
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync.now();
    });
    const connection = NetInfo.addEventListener(onReconnect(() => void sync.now()));
    return () => {
      sync.stop();
      if (scheduler.current === sync) scheduler.current = null;
      stopChanges();
      appState.remove();
      connection();
    };
  }, [signedIn, api, engine, refreshCounts, refreshUser]);

  const account = useMemo<Account>(() => {
    /** Makes the session the signed-in one, and starts syncing for it. */
    const enter = async (session: Session, saved = false) => {
      if (!saved) await api.setSession(session);
      switching.current = null;
      profileMissing.current = false;
      setUserId(session.user.id);
      setAccountDeleted(false);
      setUser(session.user);
      setProblem(null);
      setError(null);
      setPulled(false);
      setSignedIn(true);
      void refreshCounts();
      // Already signed in, as after "sign in again": the effect above won't start over.
      void scheduler.current?.now();
    };

    /**
     * The phone's data is attached to the account first. If it holds another account's, nothing
     * is saved until the person has agreed to remove it.
     */
    const signInWith = async (session: Session, wipe = false): Promise<Entered> => {
      if (wipe) {
        // Removing the old data can't be undone, so the sign-in is saved first: if that fails,
        // nothing has gone. If the removal fails, the sign-in is taken back.
        await api.setSession(session);
        try {
          await engine.attach(session.user.id, true);
        } catch (failed) {
          await api.setSession(null).catch(() => {});
          throw failed;
        }
        await enter(session, true);
        return { needsWipe: false };
      }
      const attached = await engine.attach(session.user.id, false);
      if (attached.needsWipe) {
        switching.current = { session };
        return attached;
      }
      await enter(session);
      return attached;
    };

    /** After this phone's data is dealt with: nothing more to sync, nobody signed in. */
    const leave = async (deleted: boolean) => {
      // A token that can't be cleared mustn't keep the screens signed in.
      await api.signOut().catch(() => {});
      scheduler.current?.stop();
      scheduler.current = null;
      setSignedIn(false);
      setUserId(null);
      setAccountDeleted(deleted);
      profileMissing.current = true;
      setUser(null);
      setProblem(null);
      setError(null);
      setPulled(false);
      void refreshCounts();
    };

    return {
      enabled: true,
      signedIn,
      userId,
      accountDeleted,
      user,
      syncing,
      problem,
      error,
      // Nothing syncs until the email is confirmed, so no other phone can have made the entries.
      waitingForFirstSync:
        signedIn === undefined ||
        (signedIn && !pulled && problem === null && user?.emailVerified !== false),
      counts,
      updateRequired,
      async signIn(email, password) {
        return signInWith(await api.signIn({ email, password, deviceName: deviceName() }));
      },
      async confirmSwitch() {
        const waiting = switching.current;
        if (!waiting) return;
        const session = 'signUp' in waiting ? await api.signUp(waiting.signUp) : waiting.session;
        // The account now exists: if the removal fails, trying again must not sign up twice.
        switching.current = { session };
        await signInWith(session, true);
      },
      async cancelSwitch() {
        switching.current = null;
      },
      async signUp(name, email, password) {
        const request = { name, email, password, deviceName: deviceName() };
        // Ask about the old data before an account exists, so giving up leaves nothing behind.
        const room = await engine.roomForNewAccount();
        if (room.needsWipe) {
          switching.current = { signUp: request };
          return room;
        }
        return signInWith(await api.signUp(request));
      },
      verifyEmail: async (code) => {
        await api.verifyEmail(code);
        await refreshUser();
        void scheduler.current?.now();
      },
      resendCode: async () => {
        await api.resendCode();
      },
      requestReset: async (email) => {
        await api.requestReset(email);
      },
      confirmReset: async (email, code, newPassword) => {
        await api.confirmReset({ email, code, newPassword });
      },
      changePassword: async (currentPassword, newPassword) => {
        await api.changePassword({ currentPassword, newPassword, deviceName: deviceName() });
        // A sync that was under way lost its sign-in with the old password; start afresh.
        setProblem(null);
        setError(null);
        void scheduler.current?.now();
      },
      async syncNow() {
        await scheduler.current?.now();
        // Said in words by whoever asked (Sync now, pull-to-refresh).
        if (failure.current) throw failure.current;
      },
      async prepareSignOut() {
        try {
          await engine.sync();
        } catch {
          // Reported below, as entries that haven't gone.
        }
        const now = await getSyncCounts();
        setCounts(now);
        return now.unsynced;
      },
      async signOut({ keep, accountGone = false }) {
        await engine.signOut({ keep, accountGone });
        await leave(accountGone);
      },
      async deleteAccount(password) {
        deleting.current = true;
        let wipeFailed: { why: unknown } | null = null;
        try {
          try {
            // The server first: if it says no, nothing has changed here.
            await api.deleteAccount(password);
          } catch (refused) {
            // Already gone: an earlier try went through but its answer was lost.
            if (!(refused instanceof ApiRequestError && refused.code === 'account_deleted')) {
              throw refused;
            }
          }
          try {
            await engine.signOut({ keep: false, accountGone: true });
          } catch (why) {
            wipeFailed = { why };
          }
          // Signed out whatever happens: the account no longer exists, and a retry could only
          // be told so.
          await leave(true);
        } finally {
          deleting.current = false;
        }
        if (wipeFailed) throw new PhoneNotWipedError(wipeFailed.why);
      },
    };
  }, [
    api,
    engine,
    signedIn,
    userId,
    accountDeleted,
    user,
    syncing,
    problem,
    error,
    pulled,
    counts,
    updateRequired,
    refreshCounts,
    refreshUser,
  ]);

  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}
