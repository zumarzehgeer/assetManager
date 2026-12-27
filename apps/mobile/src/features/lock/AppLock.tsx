/**
 * The optional lock (plan section 8): asks on opening, and again after a minute away. While it
 * is on, the app can't be screenshotted and is blank in the recent apps view.
 */
import * as ScreenCapture from 'expo-screen-capture';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, BackHandler, Modal } from 'react-native';

import { LockScreen } from './LockScreen';
import { clearTries, deletePin, readPin, savePin } from './pin';

export const LOCK_AFTER_MS = 60_000;

export interface AppLockControls {
  enabled: boolean;
  /** Whether the lock screen is covering the app right now. */
  locked: boolean;
  /** Whether this is the PIN that is set. */
  matches: (pin: string) => boolean;
  enable: (pin: string) => Promise<void>;
  disable: () => Promise<void>;
}

const AppLockContext = createContext<AppLockControls | null>(null);

export function useAppLock(): AppLockControls {
  const lock = useContext(AppLockContext);
  if (!lock) throw new Error('useAppLock must be used inside <AppLock>');
  return lock;
}

export function AppLock({ children }: { children: ReactNode }) {
  /** `undefined` until secure storage has answered, and `null` when there is no lock. */
  const [pin, setPin] = useState<string | null>();
  const [locked, setLocked] = useState(true);
  /** Nothing of the app is drawn until it has been unlocked once. */
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    readPin().then(
      (saved) => {
        setPin(saved);
        if (saved !== null) return;
        setLocked(false);
        setOpened(true);
      },
      // Can't tell whether there is a lock, so keep it shut: the phone's own unlock opens it.
      () => setPin(''),
    );
  }, []);

  const enabled = pin !== undefined && pin !== null;

  useEffect(() => {
    if (pin === undefined) return;
    const set = enabled
      ? ScreenCapture.preventScreenCaptureAsync()
      : ScreenCapture.allowScreenCaptureAsync();
    void set.catch(() => {});
  }, [pin, enabled]);

  useEffect(() => {
    if (!enabled) return;
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt ??= Date.now();
      if (state !== 'active') return;
      if (leftAt !== null && Date.now() - leftAt >= LOCK_AFTER_MS) setLocked(true);
      leftAt = null;
    });
    return () => subscription.remove();
  }, [enabled]);

  const controls = useMemo<AppLockControls>(
    () => ({
      enabled,
      locked,
      // An unreadable PIN is '', which nothing typed may match.
      matches: (typed) => !!pin && typed === pin,
      enable: async (next) => {
        await savePin(next);
        setPin(next);
      },
      disable: async () => {
        await deletePin();
        setPin(null);
      },
    }),
    [enabled, locked, pin],
  );

  if (pin === undefined) return null;

  const unlock = () => {
    // However it was opened, it was you.
    void clearTries();
    setLocked(false);
    setOpened(true);
  };
  const screen = (
    <LockScreen
      matches={controls.matches}
      onUnlock={unlock}
      onReset={async () => {
        await controls.disable();
        unlock();
      }}
    />
  );

  return (
    <AppLockContext.Provider value={controls}>
      {opened ? children : null}
      {locked && !opened ? screen : null}
      {/* A Modal, so it also covers an open sheet. */}
      {opened ? (
        <Modal visible={locked} onRequestClose={() => BackHandler.exitApp()}>
          {locked ? screen : null}
        </Modal>
      ) : null}
    </AppLockContext.Provider>
  );
}
