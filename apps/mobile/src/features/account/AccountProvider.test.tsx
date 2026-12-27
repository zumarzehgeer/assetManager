import { act, render, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';

import { ApiRequestError } from '@/lib';

import type { Account } from './account';
import { AccountProvider } from './AccountProvider';
import { OFF, PhoneNotWipedError, useAccount } from './account';

const mockApi = {
  userId: jest.fn(async (): Promise<string | null> => 'me'),
  push: jest.fn(),
  pull: jest.fn(),
  me: jest.fn(async () => ({ id: 'me', email: 'me@example.com', name: 'Me', emailVerified: true })),
  minAppVersion: jest.fn(async () => '1.0.0'),
  signIn: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(async () => {}),
  deleteAccount: jest.fn(async () => {}),
  setSession: jest.fn(async () => {}),
  verifyEmail: jest.fn(),
  resendCode: jest.fn(),
  requestReset: jest.fn(),
  confirmReset: jest.fn(),
  changePassword: jest.fn(async () => {}),
};
const mockEngine = {
  sync: jest.fn(async (): Promise<boolean> => true),
  attach: jest.fn(async (): Promise<unknown> => ({ needsWipe: false })),
  roomForNewAccount: jest.fn(async (): Promise<unknown> => ({ needsWipe: false })),
  signOut: jest.fn(async () => {}),
};
let mockChanged: (() => void) | undefined;

jest.mock('./config', () => ({ syncSettings: { enabled: true, apiUrl: 'http://server/v1' } }));
jest.mock('./tokenStore', () => ({ secureTokenStore: {} }));
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));
jest.mock('@/db', () => ({
  getSyncEngine: () => mockEngine,
  getSyncCounts: async () => ({ stuck: 0, unsynced: 0 }),
  onLocalChange: (listener: () => void) => {
    mockChanged = listener;
    return () => {};
  },
}));
jest.mock('@/lib', () => ({
  ...jest.requireActual('@/lib'),
  createApiClient: () => mockApi,
}));

let latest: Account;
function Probe({ onSeen }: { onSeen: (account: Account) => void }) {
  const account = useAccount();
  useEffect(() => {
    onSeen(account);
  });
  return null;
}
const mount = () =>
  render(
    <AccountProvider>
      <Probe
        onSeen={(account) => {
          latest = account;
        }}
      />
    </AccountProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  // So no check passes on what an earlier test left behind.
  latest = { ...OFF, signedIn: undefined, waitingForFirstSync: true };
  mockApi.userId.mockResolvedValue('me');
  mockApi.minAppVersion.mockResolvedValue('1.0.0');
  mockEngine.sync.mockResolvedValue(true);
  mockEngine.signOut.mockResolvedValue(undefined);
  mockEngine.attach.mockResolvedValue({ needsWipe: false });
  mockEngine.roomForNewAccount.mockResolvedValue({ needsWipe: false });
});

describe('AccountProvider', () => {
  it('syncs on opening when signed in, and only then lets repeating entries be made', async () => {
    await mount();
    await waitFor(() => expect(latest.waitingForFirstSync).toBe(false));
    expect(mockEngine.sync).toHaveBeenCalled();
    expect(latest.user?.email).toBe('me@example.com');
  });

  it('does nothing while signed out, and does not hold back repeating entries', async () => {
    mockApi.userId.mockResolvedValue(null);
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(false));
    expect(mockEngine.sync).not.toHaveBeenCalled();
    expect(latest.waitingForFirstSync).toBe(false);
  });

  it('says to sign in again when the session has run out, keeping the data', async () => {
    mockEngine.sync.mockRejectedValue(new ApiRequestError('session_expired', 'x'));
    await mount();
    await waitFor(() => expect(latest.problem).toBe('sign_in_again'));
    expect(mockEngine.signOut).not.toHaveBeenCalled();
  });

  it('notes an account deleted elsewhere', async () => {
    mockEngine.sync.mockRejectedValue(new ApiRequestError('account_deleted', 'x'));
    await mount();
    await waitFor(() => expect(latest.problem).toBe('account_deleted'));
  });

  it('asks for an update when the server wants a newer version', async () => {
    mockApi.minAppVersion.mockResolvedValue('2.0.0');
    await mount();
    await waitFor(() => expect(latest.updateRequired).toBe(true));
  });

  it('takes over from another account only once that is agreed to', async () => {
    mockApi.userId.mockResolvedValue(null);
    const session = { user: { id: 'new' }, accessToken: 'a', refreshToken: 'r' };
    mockApi.signIn.mockResolvedValue(session);
    mockEngine.attach.mockResolvedValueOnce({ needsWipe: true, unsynced: 4 });
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(false));

    let answer: unknown;
    await act(async () => {
      answer = await latest.signIn('a@b.co', 'pw');
    });
    expect(answer).toEqual({ needsWipe: true, unsynced: 4 });
    expect(latest.signedIn).toBe(false);

    await act(async () => {
      await latest.confirmSwitch();
    });
    expect(mockEngine.attach).toHaveBeenLastCalledWith('new', true);
    expect(latest.signedIn).toBe(true);
  });

  it('saves nothing of a sign-in that was not agreed to', async () => {
    mockApi.userId.mockResolvedValue(null);
    mockApi.signIn.mockResolvedValue({ user: { id: 'new' }, accessToken: 'a', refreshToken: 'r' });
    mockEngine.attach.mockResolvedValueOnce({ needsWipe: true, unsynced: 0 });
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(false));
    await act(async () => {
      await latest.signIn('a@b.co', 'pw');
      await latest.cancelSwitch();
    });
    expect(mockApi.setSession).not.toHaveBeenCalled();
    expect(mockEngine.signOut).not.toHaveBeenCalled();
    expect(latest.signedIn).toBe(false);
  });

  it('asks about another account’s data when creating an account too', async () => {
    mockApi.userId.mockResolvedValue(null);
    mockApi.signUp.mockResolvedValue({ user: { id: 'new' }, accessToken: 'a', refreshToken: 'r' });
    mockEngine.roomForNewAccount.mockResolvedValueOnce({ needsWipe: true, unsynced: 2 });
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(false));
    let answer: unknown;
    await act(async () => {
      answer = await latest.signUp('Me', 'a@b.co', 'long enough');
    });
    expect(answer).toEqual({ needsWipe: true, unsynced: 2 });
    // Nothing exists until the person agrees: giving up leaves no account behind.
    expect(mockApi.signUp).not.toHaveBeenCalled();
    expect(mockApi.setSession).not.toHaveBeenCalled();
  });

  it('creates the account only after the person agrees to the removal', async () => {
    mockApi.userId.mockResolvedValue(null);
    mockApi.signUp.mockResolvedValue({ user: { id: 'new' }, accessToken: 'a', refreshToken: 'r' });
    mockEngine.roomForNewAccount.mockResolvedValueOnce({ needsWipe: true, unsynced: 2 });
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(false));
    await act(async () => {
      await latest.signUp('Me', 'a@b.co', 'long enough');
    });
    await act(async () => {
      await latest.confirmSwitch();
    });
    expect(mockApi.signUp).toHaveBeenCalledTimes(1);
    expect(mockEngine.attach).toHaveBeenLastCalledWith('new', true);
    await waitFor(() => expect(latest.signedIn).toBe(true));
  });

  it('takes the sign-in back if the removal fails, and saves it first so a save failure loses nothing', async () => {
    mockApi.userId.mockResolvedValue(null);
    mockApi.signIn.mockResolvedValue({ user: { id: 'new' }, accessToken: 'a', refreshToken: 'r' });
    mockEngine.attach.mockResolvedValueOnce({ needsWipe: true, unsynced: 0 });
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(false));
    await act(async () => {
      await latest.signIn('a@b.co', 'pw');
    });
    mockEngine.attach.mockRejectedValueOnce(new Error('disk'));
    await act(async () => {
      await expect(latest.confirmSwitch()).rejects.toThrow('disk');
    });
    expect(mockApi.setSession).toHaveBeenLastCalledWith(null);
    expect(latest.signedIn).toBe(false);
  });

  it('asks to sign in again when the saved sign-in has gone and a sync finds nothing to do', async () => {
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    mockApi.userId.mockResolvedValue(null);
    mockEngine.sync.mockResolvedValue(false);
    await act(async () => {
      await latest.syncNow();
    });
    await waitFor(() => expect(latest.problem).toBe('sign_in_again'));
  });

  it('does not sign up a second time when the removal fails and is tried again', async () => {
    mockApi.userId.mockResolvedValue(null);
    mockApi.signUp.mockResolvedValue({ user: { id: 'new' }, accessToken: 'a', refreshToken: 'r' });
    mockEngine.roomForNewAccount.mockResolvedValueOnce({ needsWipe: true, unsynced: 0 });
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(false));
    await act(async () => {
      await latest.signUp('Me', 'a@b.co', 'long enough');
    });
    mockEngine.attach.mockRejectedValueOnce(new Error('disk'));
    await act(async () => {
      await expect(latest.confirmSwitch()).rejects.toThrow('disk');
    });
    await act(async () => {
      await latest.confirmSwitch();
    });
    expect(mockApi.signUp).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(latest.signedIn).toBe(true));
  });

  it('deletes the account on the server first, then wipes this phone', async () => {
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    await act(async () => {
      await latest.deleteAccount('secret');
    });
    expect(mockApi.deleteAccount).toHaveBeenCalledWith('secret');
    expect(mockEngine.signOut).toHaveBeenCalledWith({ keep: false, accountGone: true });
    expect(latest.signedIn).toBe(false);
  });

  it('signs out, and says so, when the phone cannot be cleared after the account is gone', async () => {
    mockEngine.signOut.mockRejectedValueOnce(new Error('disk'));
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    await act(async () => {
      await expect(latest.deleteAccount('secret')).rejects.toBeInstanceOf(PhoneNotWipedError);
    });
    expect(latest.signedIn).toBe(false);
  });

  it('does not sync while the account is being deleted', async () => {
    let finish: () => void = () => {};
    mockApi.deleteAccount.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    mockEngine.sync.mockClear();
    let deleting: Promise<void> = Promise.resolve();
    await act(async () => {
      deleting = latest.deleteAccount('secret');
      await latest.syncNow();
    });
    expect(mockEngine.sync).not.toHaveBeenCalled();
    await act(async () => {
      finish();
      await deleting;
    });
  });

  it('finishes the wipe when an earlier try deleted the account but its answer was lost', async () => {
    mockApi.deleteAccount.mockRejectedValueOnce(new ApiRequestError('account_deleted', 'x'));
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    await act(async () => {
      await latest.deleteAccount('secret');
    });
    expect(mockEngine.signOut).toHaveBeenCalledWith({ keep: false, accountGone: true });
    expect(latest.signedIn).toBe(false);
  });

  it('leaves this phone alone when the server will not delete the account', async () => {
    mockApi.deleteAccount.mockRejectedValueOnce(new ApiRequestError('invalid_credentials', 'x'));
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    await act(async () => {
      await expect(latest.deleteAccount('wrong')).rejects.toMatchObject({
        code: 'invalid_credentials',
      });
    });
    expect(mockEngine.signOut).not.toHaveBeenCalled();
    expect(latest.signedIn).toBe(true);
  });

  it('signs out on screen even if the saved sign-in cannot be cleared', async () => {
    mockApi.signOut.mockRejectedValueOnce(new Error('storage'));
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    await act(async () => {
      await latest.signOut({ keep: false });
    });
    expect(latest.signedIn).toBe(false);
  });

  it('syncs again after signing in again while already signed in', async () => {
    await mount();
    await waitFor(() => expect(latest.waitingForFirstSync).toBe(false));
    mockEngine.sync.mockClear();
    mockApi.signIn.mockResolvedValue({ user: { id: 'me' }, accessToken: 'a', refreshToken: 'r' });
    await act(async () => {
      await latest.signIn('a@b.co', 'pw');
    });
    await waitFor(() => expect(mockEngine.sync).toHaveBeenCalled());
  });

  it('carries on as signed out when the saved sign-in cannot be read', async () => {
    mockApi.userId.mockRejectedValue(new Error('secure storage'));
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(false));
    expect(latest.waitingForFirstSync).toBe(false);
  });

  it('keeps waiting for a pull when the sync had nobody to sync for', async () => {
    mockEngine.sync.mockResolvedValue(false);
    await mount();
    await waitFor(() => expect(mockEngine.sync).toHaveBeenCalled());
    expect(latest.waitingForFirstSync).toBe(true);
  });

  it('says in words why a sync failed', async () => {
    mockEngine.sync.mockRejectedValue(new ApiRequestError('offline', 'x'));
    await mount();
    await waitFor(() => expect(latest.error).toMatch(/reach the server/));
  });

  it('keeps syncing when signing out fails', async () => {
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    mockEngine.signOut.mockRejectedValueOnce(new Error('disk'));
    await act(async () => {
      await latest.signOut({ keep: true }).catch(() => {});
    });
    expect(latest.signedIn).toBe(true);
    mockEngine.sync.mockClear();
    await act(async () => {
      await latest.syncNow();
    });
    expect(mockEngine.sync).toHaveBeenCalled();
  });

  it('signs out of the engine first, then the server', async () => {
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    await act(async () => {
      await latest.signOut({ keep: false });
    });
    expect(mockEngine.signOut).toHaveBeenCalledWith({ keep: false, accountGone: false });
    expect(mockApi.signOut).toHaveBeenCalled();
    expect(latest.signedIn).toBe(false);
  });

  it('tries to send what is waiting before reporting what would be lost', async () => {
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    mockEngine.sync.mockClear();
    mockEngine.sync.mockRejectedValue(new ApiRequestError('offline', 'x'));
    let lost = -1;
    await act(async () => {
      lost = await latest.prepareSignOut();
    });
    expect(mockEngine.sync).toHaveBeenCalled();
    expect(lost).toBe(0);
  });

  it('syncs a few seconds after a change', async () => {
    jest.useFakeTimers();
    try {
      await mount();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      mockEngine.sync.mockClear();
      await act(async () => mockChanged?.());
      await act(async () => {
        await jest.advanceTimersByTimeAsync(5_000);
      });
      expect(mockEngine.sync).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('after the whole-app review', () => {
  const me = { id: 'me', email: 'me@example.com', name: 'Me', emailVerified: true };

  it('lets repeating entries be made while the email is still to be confirmed', async () => {
    mockApi.me.mockResolvedValue({ ...me, emailVerified: false });
    mockEngine.sync.mockRejectedValue(new ApiRequestError('email_not_verified', 'x'));
    await mount();
    await waitFor(() => expect(latest.user?.emailVerified).toBe(false));
    expect(latest.waitingForFirstSync).toBe(false);
    mockApi.me.mockResolvedValue(me);
  });

  it('knows whose account it is before the server answers, and fetches the profile later', async () => {
    const offline = new ApiRequestError('offline', 'x');
    mockApi.me.mockRejectedValue(offline);
    mockEngine.sync.mockRejectedValue(offline);
    await mount();
    await waitFor(() => expect(latest.error).toMatch(/Can't reach the server/));
    expect(latest.userId).toBe('me');
    expect(latest.user).toBeNull();

    mockApi.me.mockResolvedValue(me);
    mockEngine.sync.mockResolvedValue(true);
    await act(async () => {
      await latest.syncNow();
    });
    await waitFor(() => expect(latest.user?.email).toBe('me@example.com'));
  });

  it('changes the password and carries on syncing', async () => {
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    const before = mockEngine.sync.mock.calls.length;
    await act(async () => {
      await latest.changePassword('old one', 'a new password');
    });
    expect(mockApi.changePassword).toHaveBeenCalledWith(
      expect.objectContaining({ currentPassword: 'old one', newPassword: 'a new password' }),
    );
    expect(mockEngine.sync.mock.calls.length).toBeGreaterThan(before);
  });
});

describe('signing out', () => {
  it('says whether it was because the account was deleted', async () => {
    await mount();
    await waitFor(() => expect(latest.signedIn).toBe(true));
    await act(async () => latest.signOut({ keep: true }));
    expect(latest).toMatchObject({ signedIn: false, accountDeleted: false });
    await act(async () => latest.deleteAccount('pw'));
    expect(latest).toMatchObject({ signedIn: false, accountDeleted: true });
  });
});
