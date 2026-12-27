/** What the screens can ask of the account, and a way to reach it. */
import type { User } from '@asset-manager/contracts';
import { createContext, useContext } from 'react';

/** What stops syncing until the person acts. */
export type Problem = 'sign_in_again' | 'account_deleted';

export interface SyncCounts {
  /** Rows the server wouldn't take. */
  stuck: number;
  /** Rows not sent yet. */
  unsynced: number;
}

/** Whether the phone holds another account's data that must go first. */
export type Entered = { needsWipe: false } | { needsWipe: true; unsynced: number };

export interface Account {
  /** False in a build that doesn't sync: every account screen stays hidden. */
  enabled: boolean;
  /** `undefined` while the saved sign-in is being read. */
  signedIn: boolean | undefined;
  /** Whose account it is, kept on the phone, so it is known offline too. Null when signed out. */
  userId: string | null;
  /** Signed out because the account was deleted, here or on another phone. */
  accountDeleted: boolean;
  /** Known once the server has answered. */
  user: User | null;
  syncing: boolean;
  problem: Problem | null;
  /** Why the last sync failed, in words, when it is not one of the problems above. */
  error: string | null;
  /** Whether the server has to be reached again before the repeating entries are made. */
  waitingForFirstSync: boolean;
  counts: SyncCounts;
  /** The server no longer serves this version of the app. */
  updateRequired: boolean;
  /** When the answer is `needsWipe`, call `confirmSwitch` or `cancelSwitch`. */
  signIn: (email: string, password: string) => Promise<Entered>;
  confirmSwitch: () => Promise<void>;
  cancelSwitch: () => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<Entered>;
  verifyEmail: (code: string) => Promise<void>;
  resendCode: () => Promise<void>;
  requestReset: (email: string) => Promise<void>;
  confirmReset: (email: string, code: string, newPassword: string) => Promise<void>;
  /** Signs the account's other devices out. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  syncNow: () => Promise<void>;
  /** Deletes the account on the server, then everything of it on this phone. */
  deleteAccount: (password: string) => Promise<void>;
  /** Tries to send what is waiting, and says how many entries still haven't gone. */
  prepareSignOut: () => Promise<number>;
  signOut: (options: { keep: boolean; accountGone?: boolean }) => Promise<void>;
}

/** The account is gone from the server, but this phone's copy of the data could not be removed. */
export class PhoneNotWipedError extends Error {
  constructor(readonly why?: unknown) {
    super(
      'Your account is deleted, but some of your data is still on this phone. Uninstall the app to remove it.',
    );
  }
}

export const NONE: SyncCounts = { stuck: 0, unsynced: 0 };

export const OFF: Account = {
  enabled: false,
  signedIn: false,
  userId: null,
  accountDeleted: false,
  user: null,
  syncing: false,
  problem: null,
  error: null,
  waitingForFirstSync: false,
  counts: NONE,
  updateRequired: false,
  signIn: refused,
  confirmSwitch: refused,
  cancelSwitch: refused,
  signUp: refused,
  verifyEmail: refused,
  resendCode: refused,
  requestReset: refused,
  confirmReset: refused,
  changePassword: refused,
  syncNow: refused,
  deleteAccount: refused,
  prepareSignOut: refused,
  signOut: refused,
};

function refused(): never {
  throw new Error('This build does not sync.');
}

export const AccountContext = createContext<Account>(OFF);

export const useAccount = () => useContext(AccountContext);
