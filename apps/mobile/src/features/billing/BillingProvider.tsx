/** Keeps Pro up to date from the store, and remembers it so it still works offline. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { PRO_CACHE, setSetting, useSetting } from '@/db';

import { BillingContext, refuse, type Billing } from './billing';
import { billingSettings } from './config';
import { NO_PRO, parseCache, serializeCache, stillPro, type ProState, type Who } from './pro';
import { createRevenueCatStore } from './revenueCat';
import type { Store } from './store';

let shared: Store | null | undefined;
/** The real store, made once, and only in a build that has a key. */
function realStore(): Store | null {
  if (shared === undefined) {
    shared = billingSettings.enabled ? createRevenueCatStore(billingSettings.apiKey) : null;
  }
  return shared;
}

/** A timer can't wait longer than this. */
const LONGEST_WAIT_MS = 24 * 60 * 60 * 1000;

const NOT_SIGNED_IN = 'The store does not know whose purchases these are yet.';

export interface BillingProviderProps {
  children: ReactNode;
  /** For tests; otherwise RevenueCat. */
  store?: Store | null;
}

export function BillingProvider({ children, store: given }: BillingProviderProps) {
  const store = given === undefined ? realStore() : given;
  const saved = useSetting(PRO_CACHE);
  // `undefined` until the account is known.
  const [who, setWho] = useState<Who | undefined>(undefined);
  const [live, setLive] = useState<ProState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  /** Whose purchases the app wants the store to be showing. */
  const wanted = useRef<Who | undefined>(undefined);
  /** Whose purchases the store has confirmed it is showing; answers about anyone else are stale. */
  const confirmed = useRef<Who | undefined>(undefined);
  /** Goes up on each switch of account, so an answer for the last one is dropped. */
  const switches = useRef(0);
  /** Whether the store still has to let go of a deleted account. */
  const forgetting = useRef(false);
  const connecting = useRef<Promise<void> | null>(null);

  const commit = useCallback((state: ProState, owner: Who) => {
    setLive(state);
    setNow(Date.now());
    void setSetting(PRO_CACHE, serializeCache(owner, state)).catch(() => undefined);
  }, []);

  /** Points the store at this account. Until it answers, nothing it says is believed. */
  const connect = useCallback(
    (owner: Who) => {
      if (!store) return Promise.resolve();
      switches.current += 1;
      const mine = switches.current;
      confirmed.current = undefined;
      const attempt = store.identify(owner, forgetting.current).then(
        (state) => {
          if (mine !== switches.current) return;
          confirmed.current = owner;
          forgetting.current = false;
          commit(state, owner);
        },
        // Offline: the saved answer stays, and the next foreground tries again.
        () => undefined,
      );
      connecting.current = attempt;
      return attempt;
    },
    [store, commit],
  );

  const identify = useCallback(
    (userId: string | null, forget = false) => {
      if (!store || (wanted.current === userId && !forget)) return;
      wanted.current = userId;
      forgetting.current = forget;
      setWho(userId);
      if (forget) commit(NO_PRO, null);
      else if (userId !== null) setLive(null);
      void connect(userId);
    },
    [store, connect, commit],
  );

  /** Resolves once the store is showing this account's purchases, or fails. */
  const settle = useCallback(async () => {
    const owner = wanted.current;
    if (owner === undefined) throw new Error(NOT_SIGNED_IN);
    if (confirmed.current !== owner) await connecting.current;
    if (confirmed.current !== owner && wanted.current === owner) await connect(owner);
    if (confirmed.current !== owner || wanted.current !== owner) throw new Error(NOT_SIGNED_IN);
    return owner;
  }, [connect]);

  const refresh = useCallback(() => {
    const owner = wanted.current;
    if (!store || owner === undefined) return;
    if (confirmed.current !== owner) {
      void connect(owner);
      return;
    }
    const mine = switches.current;
    store.current().then(
      (state) => {
        if (mine === switches.current) commit(state, owner);
      },
      () => undefined,
    );
  }, [store, connect, commit]);

  useEffect(() => {
    if (!store) return;
    const stop = store.onChange((state) => {
      const owner = wanted.current;
      if (owner !== undefined && confirmed.current === owner) commit(state, owner);
    });
    const watch = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        setNow(Date.now());
        refresh();
      }
    });
    return () => {
      stop();
      watch.remove();
    };
  }, [store, commit, refresh]);

  const state = useMemo(() => live ?? parseCache(saved, who) ?? NO_PRO, [live, saved, who]);

  // Pro that ends while the app is open is noticed when it does. Not once it already has: the
  // saved answer stays marked active until the store speaks, and a timer would only spin.
  useEffect(() => {
    if (!state.active || state.expiresAt === null || state.expiresAt <= now) return;
    const wait = Math.min(state.expiresAt - Date.now() + 1000, LONGEST_WAIT_MS);
    const timer = setTimeout(() => setNow(Date.now()), Math.max(wait, 1000));
    return () => clearTimeout(timer);
  }, [state, now]);

  const buy = useCallback<Billing['buy']>(
    async (planId) => {
      if (!store) return refuse();
      const owner = await settle();
      const result = await store.buy(planId);
      if (result.done && wanted.current === owner) commit(result.state, owner);
      return result;
    },
    [store, settle, commit],
  );

  const restore = useCallback<Billing['restore']>(async () => {
    if (!store) return refuse();
    const owner = await settle();
    const result = await store.restore();
    if (wanted.current === owner) commit(result, owner);
    return result;
  }, [store, settle, commit]);

  const value = useMemo<Billing>(
    () => ({
      available: store !== null,
      pro: store === null || (saved !== undefined && stillPro(state, now)),
      subscribed: store !== null && stillPro(state, now),
      state,
      ready: store === null || saved !== undefined,
      plans: store ? store.plans : refuse,
      buy,
      restore,
      identify,
    }),
    [store, saved, state, now, buy, restore, identify],
  );

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}
