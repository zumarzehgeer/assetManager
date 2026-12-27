/**
 * The app-lock PIN, kept in the phone's secure storage. A PIN being there is what turns the
 * lock on: secure storage is left out of Android's backup, so a restored phone starts
 * unlocked instead of asking for a PIN it no longer has (plan section 8).
 */
import * as SecureStore from 'expo-secure-store';

const KEY = 'app_lock_pin';
const TRIES_KEY = 'app_lock_tries';

export const MIN_PIN = 4;
export const MAX_PIN = 8;
export const PIN_PATTERN = new RegExp(`^\\d{${MIN_PIN},${MAX_PIN}}$`);

export const readPin = () => SecureStore.getItemAsync(KEY);
export const savePin = (pin: string) => SecureStore.setItemAsync(KEY, pin);
export const deletePin = () => SecureStore.deleteItemAsync(KEY);

/** Wrong PINs in a row, kept so closing the app doesn't start the count again. */
export interface Tries {
  wrong: number;
  /** When the next one is allowed, as a timestamp; 0 for now. */
  until: number;
}
export const NO_TRIES: Tries = { wrong: 0, until: 0 };

const FREE_TRIES = 5;
const FIRST_WAIT_MS = 30_000;
const LONGEST_WAIT_MS = 15 * 60_000;

/** After five wrong PINs you wait 30 seconds, then twice as long after each further one. */
export function afterWrong({ wrong }: Tries, now: number): Tries {
  const next = wrong + 1;
  if (next < FREE_TRIES) return { wrong: next, until: 0 };
  const wait = Math.min(FIRST_WAIT_MS * 2 ** (next - FREE_TRIES), LONGEST_WAIT_MS);
  return { wrong: next, until: now + wait };
}

export async function readTries(now: number): Promise<Tries> {
  try {
    const saved = JSON.parse((await SecureStore.getItemAsync(TRIES_KEY)) ?? 'null') as Tries | null;
    if (!saved || !Number.isInteger(saved.wrong) || !Number.isFinite(saved.until)) return NO_TRIES;
    // Never longer than the longest wait, even if the phone's clock was moved back.
    return { wrong: saved.wrong, until: Math.min(saved.until, now + LONGEST_WAIT_MS) };
  } catch {
    return NO_TRIES;
  }
}
export const saveTries = (tries: Tries) =>
  SecureStore.setItemAsync(TRIES_KEY, JSON.stringify(tries)).catch(() => {});
export const clearTries = () => SecureStore.deleteItemAsync(TRIES_KEY).catch(() => {});
