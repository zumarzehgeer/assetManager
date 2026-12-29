import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, usePathname } from 'expo-router';

import { ApiRequestError } from '@/lib';
import { BillingContext, OFF as NO_BILLING } from '@/features/billing';
import { renderWithTheme } from '@/test/render';
import { ToastProvider } from '@/ui';

import { NONE, PhoneNotWipedError, type Account } from './account';
import { AccountPrompts } from './AccountPrompts';
import { AccountProvider } from './AccountProvider';
import { AccountSection } from './AccountSection';
import { ChangePasswordScreen } from './ChangePasswordScreen';
import { DeleteAccountScreen } from './DeleteAccountScreen';
import { ResetPasswordScreen } from './ResetPasswordScreen';
import { SignInScreen } from './SignInScreen';
import { SignUpScreen } from './SignUpScreen';
import { UpdateRequiredScreen } from './UpdateRequiredScreen';
import { useSyncRefresh } from './useSyncRefresh';
import { VerifyEmailScreen } from './VerifyEmailScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
let mockLastSynced: string | null | undefined = null;
let mockTiedTo: string | null = null;
let mockLocked = false;
jest.mock('@/features/lock', () => ({ useAppLock: () => ({ locked: mockLocked }) }));
jest.mock('@/db', () => ({
  LAST_SYNCED: 'last_synced',
  SYNC_ACCOUNT: 'sync_account',
  SYNC_DETACHED: 'sync_detached',
  useSetting: (key: string) =>
    key === 'last_synced' ? mockLastSynced : key === 'sync_account' ? mockTiedTo : null,
}));

const user = { id: 'u', email: 'me@example.com', name: 'Me', emailVerified: true };
const ok = async () => {};

function fake(over: Partial<Account> = {}): Account {
  return {
    enabled: true,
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
    signIn: jest.fn(async () => ({ needsWipe: false as const })),
    confirmSwitch: jest.fn(ok),
    cancelSwitch: jest.fn(ok),
    signUp: jest.fn(async () => ({ needsWipe: false as const })),
    verifyEmail: jest.fn(ok),
    resendCode: jest.fn(ok),
    requestReset: jest.fn(ok),
    confirmReset: jest.fn(ok),
    changePassword: jest.fn(ok),
    syncNow: jest.fn(ok),
    deleteAccount: jest.fn(ok),
    prepareSignOut: jest.fn(async () => 0),
    signOut: jest.fn(ok),
    ...over,
  };
}

const show = (account: Account, ui: React.ReactElement) =>
  renderWithTheme(
    <AccountProvider value={account}>
      <ToastProvider>{ui}</ToastProvider>
    </AccountProvider>,
  );
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));

beforeEach(() => {
  jest.clearAllMocks();
  mockLastSynced = null;
  mockTiedTo = null;
  mockLocked = false;
});

describe('SignInScreen', () => {
  it('checks the form before asking the server', async () => {
    const account = fake();
    await show(account, <SignInScreen />);
    await type('Email', 'nope');
    await press('Sign in');
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    expect(account.signIn).not.toHaveBeenCalled();
  });

  it('signs in and returns to settings', async () => {
    const account = fake();
    await show(account, <SignInScreen />);
    await type('Email', 'me@example.com');
    await type('Password', 'secret');
    await press('Sign in');
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/settings'));
    expect(account.signIn).toHaveBeenCalledWith('me@example.com', 'secret');
  });

  it('says plainly when the details are wrong', async () => {
    const account = fake({
      signIn: jest.fn(async () => {
        throw new ApiRequestError('invalid_credentials', 'x');
      }),
    });
    await show(account, <SignInScreen />);
    await type('Email', 'me@example.com');
    await type('Password', 'secret');
    await press('Sign in');
    expect(await screen.findByText('That email and password do not match.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('asks before replacing another account’s data, and can be cancelled', async () => {
    const account = fake({
      signIn: jest.fn(async () => ({ needsWipe: true as const, unsynced: 2 })),
    });
    await show(account, <SignInScreen />);
    await type('Email', 'me@example.com');
    await type('Password', 'secret');
    await press('Sign in');
    expect(await screen.findByText(/2 entries that never reached the server/)).toBeTruthy();
    await press('Cancel');
    await waitFor(() => expect(account.cancelSwitch).toHaveBeenCalled());
    expect(account.confirmSwitch).not.toHaveBeenCalled();
  });

  it('removes the old data once agreed to', async () => {
    const account = fake({
      signIn: jest.fn(async () => ({ needsWipe: true as const, unsynced: 0 })),
    });
    await show(account, <SignInScreen />);
    await type('Email', 'me@example.com');
    await type('Password', 'secret');
    await press('Sign in');
    await screen.findByText("Replace this phone's data?");
    await press('Remove it and continue');
    await waitFor(() => expect(account.confirmSwitch).toHaveBeenCalled());
    expect(router.replace).toHaveBeenCalledWith('/settings');
  });
});

describe('SignUpScreen', () => {
  it('wants a name, an email and a long enough password', async () => {
    const account = fake();
    await show(account, <SignUpScreen />);
    await press('Create account');
    expect(screen.getByText('Enter your name.')).toBeTruthy();
    expect(account.signUp).not.toHaveBeenCalled();
  });

  it('creates the account and asks for the code', async () => {
    const account = fake();
    await show(account, <SignUpScreen />);
    await type('Your name', 'Me');
    await type('Email', 'me@example.com');
    await type('Password', 'long enough');
    await press('Create account');
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/verify-email'));
    expect(account.signUp).toHaveBeenCalledWith('Me', 'me@example.com', 'long enough');
  });

  it('says when the email is taken', async () => {
    await show(
      fake({
        signUp: jest.fn(async () => {
          throw new ApiRequestError('email_taken', 'x');
        }),
      }),
      <SignUpScreen />,
    );
    await type('Your name', 'Me');
    await type('Email', 'me@example.com');
    await type('Password', 'long enough');
    await press('Create account');
    expect(await screen.findByText(/already an account with that email/)).toBeTruthy();
  });
});

describe('VerifyEmailScreen', () => {
  it('only sends a 6-digit code', async () => {
    const account = fake({ user });
    await show(account, <VerifyEmailScreen />);
    await type('Code', '12');
    await press('Confirm');
    expect(await screen.findByText('Enter the 6-digit code.')).toBeTruthy();
    await type('Code', '123456');
    await press('Confirm');
    await waitFor(() => expect(account.verifyEmail).toHaveBeenCalledWith('123456'));
    expect(router.replace).toHaveBeenCalledWith('/settings');
  });

  it('sends a new code', async () => {
    const account = fake({ user });
    await show(account, <VerifyEmailScreen />);
    await press('Send a new code');
    await waitFor(() => expect(account.resendCode).toHaveBeenCalled());
    expect(await screen.findByText('We sent a new code')).toBeTruthy();
  });
});

describe('ResetPasswordScreen', () => {
  it('asks for a code, then uses it', async () => {
    const account = fake();
    await show(account, <ResetPasswordScreen />);
    await type('Email', 'me@example.com');
    await press('Send a code');
    await waitFor(() => expect(account.requestReset).toHaveBeenCalledWith('me@example.com'));
    await type('Code', '123456');
    await type('New password', 'a new password');
    await press('Change password');
    await waitFor(() =>
      expect(account.confirmReset).toHaveBeenCalledWith(
        'me@example.com',
        '123456',
        'a new password',
      ),
    );
    expect(router.replace).toHaveBeenCalledWith('/sign-in');
  });

  it('can send another code, or go back to another email', async () => {
    const account = fake();
    await show(account, <ResetPasswordScreen />);
    await type('Email', 'me@example.com');
    await press('Send a code');
    await press('Send a new code');
    await waitFor(() => expect(account.requestReset).toHaveBeenCalledTimes(2));
    await press('Use another email');
    await type('Email', 'other@example.com');
    await press('Send a code');
    await waitFor(() => expect(account.requestReset).toHaveBeenLastCalledWith('other@example.com'));
  });
});

describe('ChangePasswordScreen', () => {
  it('changes the password, and says when the current one is wrong', async () => {
    const changePassword = jest
      .fn<Promise<void>, [string, string]>()
      .mockRejectedValueOnce(new ApiRequestError('invalid_credentials', 'x'))
      .mockResolvedValue(undefined);
    await show(fake({ signedIn: true, user, changePassword }), <ChangePasswordScreen />);
    await press('Change password');
    expect(screen.getByText('Enter your current password.')).toBeTruthy();
    expect(changePassword).not.toHaveBeenCalled();

    await type('Current password', 'old');
    await type('New password', 'a new password');
    await press('Change password');
    expect(await screen.findByText('That is not your current password.')).toBeTruthy();
    await press('Change password');
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(changePassword).toHaveBeenLastCalledWith('old', 'a new password');
  });
});

describe('AccountSection', () => {
  it('is not there in a build that does not sync', async () => {
    await show(fake({ enabled: false }), <AccountSection />);
    expect(screen.queryByText('Account')).toBeNull();
  });

  it('invites you to sign in or create an account', async () => {
    await show(fake(), <AccountSection />);
    await press('Sign in');
    expect(router.push).toHaveBeenCalledWith('/sign-in');
    await press('Create account');
    expect(router.push).toHaveBeenCalledWith('/sign-up');
  });

  it('shows who is signed in, when it last synced, and what is stuck', async () => {
    mockLastSynced = new Date(Date.now() - 5 * 60_000).toISOString();
    const account = fake({ signedIn: true, user, counts: { stuck: 2, unsynced: 0 } });
    await show(account, <AccountSection />);
    expect(screen.getByText('Signed in as me@example.com')).toBeTruthy();
    expect(screen.getByText('Last synced 5 min ago')).toBeTruthy();
    expect(screen.getByText(/2 entries couldn't sync/)).toBeTruthy();
    await press('Sync now');
    expect(account.syncNow).toHaveBeenCalled();
  });

  it('asks for the confirmation before anything syncs', async () => {
    await show(
      fake({ signedIn: true, user: { ...user, emailVerified: false } }),
      <AccountSection />,
    );
    await press('Confirm email');
    expect(router.push).toHaveBeenCalledWith('/verify-email');
    expect(screen.queryByLabelText('Sync now')).toBeTruthy();
  });

  it('only asks to sign in again when the session ran out', async () => {
    await show(fake({ signedIn: true, user, problem: 'sign_in_again' }), <AccountSection />);
    expect(screen.getByText(/Your data on this phone is safe/)).toBeTruthy();
    await press('Sign in');
    expect(router.push).toHaveBeenCalledWith('/sign-in');
  });

  it('syncs before signing out, then warns about entries that did not go (F27)', async () => {
    const account = fake({
      signedIn: true,
      user,
      counts: { stuck: 0, unsynced: 3 },
      prepareSignOut: jest.fn(async () => 3),
    });
    await show(account, <AccountSection />);
    await press('Sign out');
    expect(await screen.findByText(/3 entries haven't synced and will be lost/)).toBeTruthy();
    await press('Remove data and sign out');
    await waitFor(() =>
      expect(account.signOut).toHaveBeenCalledWith({ keep: false, accountGone: false }),
    );
  });

  it('can keep the data when signing out', async () => {
    const account = fake({ signedIn: true, user });
    await show(account, <AccountSection />);
    await press('Sign out');
    await screen.findByText('Keep a copy of your data on this phone, or remove it?');
    await press('Keep data and sign out');
    await waitFor(() =>
      expect(account.signOut).toHaveBeenCalledWith({ keep: true, accountGone: false }),
    );
  });

  it('lets you decide about the data of an account deleted elsewhere (F34)', async () => {
    const account = fake({ signedIn: true, user, problem: 'account_deleted' });
    await show(account, <AccountSection />);
    await press('Choose');
    await act(async () => {});
    await press('Keep data and sign out');
    await waitFor(() =>
      expect(account.signOut).toHaveBeenCalledWith({ keep: true, accountGone: true }),
    );
  });
});

describe('after the review', () => {
  it('asks before an account is created over another account’s data', async () => {
    const account = fake({
      signUp: jest.fn(async () => ({ needsWipe: true as const, unsynced: 1 })),
    });
    await show(account, <SignUpScreen />);
    await type('Your name', 'Me');
    await type('Email', 'me@example.com');
    await type('Password', 'long enough');
    await press('Create account');
    expect(await screen.findByText(/1 entry that never reached the server/)).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
    await press('Remove it and continue');
    await waitFor(() => expect(account.confirmSwitch).toHaveBeenCalled());
    expect(router.replace).toHaveBeenCalledWith('/verify-email');
  });

  it('asks for a new password in words that fit', async () => {
    await show(fake(), <SignUpScreen />);
    await type('Your name', 'Me');
    await type('Email', 'me@example.com');
    await type('Password', 'short');
    await press('Create account');
    expect(await screen.findByText('Use 8 to 128 characters.')).toBeTruthy();
    expect(screen.queryByText('Enter your password.')).toBeNull();
  });

  it('shows why a sync failed', async () => {
    await show(
      fake({
        signedIn: true,
        user,
        error: "Can't reach the server. Check your connection and try again.",
      }),
      <AccountSection />,
    );
    expect(screen.getByText(/Can't reach the server/)).toBeTruthy();
  });

  it('offers no sign-out or sync for a deleted account', async () => {
    await show(fake({ signedIn: true, user, problem: 'account_deleted' }), <AccountSection />);
    expect(screen.queryByLabelText('Sign out')).toBeNull();
    expect(screen.queryByLabelText('Sync now')).toBeNull();
  });

  it('says kept data may join any account once the old one is gone (F34)', async () => {
    await show(fake({ signedIn: true, user, problem: 'account_deleted' }), <AccountSection />);
    await press('Choose');
    expect(
      await screen.findByText('Kept data can join any account you sign in to or create next.'),
    ).toBeTruthy();
  });

  it('makes removing the data the first choice when signing out (F27)', async () => {
    await show(fake({ signedIn: true, user }), <AccountSection />);
    await press('Sign out');
    const labels = (await screen.findAllByRole('button')).map((b) => b.props.accessibilityLabel);
    const remove = labels.indexOf('Remove data and sign out');
    expect(remove).toBeGreaterThan(-1);
    expect(remove).toBeLessThan(labels.indexOf('Keep data and sign out'));
  });

  it('makes keeping the data the first choice when the account is gone', async () => {
    await show(fake({ signedIn: true, user, problem: 'account_deleted' }), <AccountPrompts />);
    const labels = (await screen.findAllByRole('button')).map((b) => b.props.accessibilityLabel);
    const keep = labels.indexOf('Keep data and sign out');
    expect(keep).toBeGreaterThan(-1);
    expect(keep).toBeLessThan(labels.indexOf('Remove data and sign out'));
  });

  it.each([
    [false, undefined],
    [true, 'a control'],
  ])('pull to refresh when signed in is %s', async (signedIn, expected) => {
    const seen: unknown[] = [];
    function Probe() {
      seen.push(useSyncRefresh() ? 'a control' : undefined);
      return null;
    }
    await show(fake({ signedIn }), <Probe />);
    expect(seen.at(-1)).toBe(expected);
  });
});

it('tells you to update, and that the data is safe', async () => {
  await renderWithTheme(<UpdateRequiredScreen />);
  expect(screen.getByText('Please update the app')).toBeTruthy();
  expect(screen.getByText(/Your data is safe on this phone/)).toBeTruthy();
});

describe('AccountPrompts', () => {
  it('asks to sign in again, wherever the person is', async () => {
    await show(fake({ signedIn: true, user, problem: 'sign_in_again' }), <AccountPrompts />);
    expect(await screen.findByText(/Your sign-in has run out/)).toBeTruthy();
    await press('Sign in');
    expect(router.push).toHaveBeenCalledWith('/sign-in');
  });

  it('can be put off', async () => {
    await show(fake({ signedIn: true, user, problem: 'sign_in_again' }), <AccountPrompts />);
    await press('Not now');
    expect(screen.queryByText(/Your sign-in has run out/)).toBeNull();
  });

  it('asks what to do with the data when the account was deleted', async () => {
    const account = fake({ signedIn: true, user, problem: 'account_deleted' });
    await show(account, <AccountPrompts />);
    expect(await screen.findByText('Account not found')).toBeTruthy();
    await press('Keep data and sign out');
    await waitFor(() =>
      expect(account.signOut).toHaveBeenCalledWith({ keep: true, accountGone: true }),
    );
  });

  it('stays quiet while the app is locked', async () => {
    mockLocked = true;
    await show(fake({ signedIn: true, user, problem: 'account_deleted' }), <AccountPrompts />);
    expect(screen.queryByText('Account not found')).toBeNull();
  });

  it('does not ask to sign in again on the sign-in screen itself', async () => {
    jest.mocked(usePathname).mockReturnValueOnce('/sign-in');
    await show(fake({ signedIn: true, user, problem: 'sign_in_again' }), <AccountPrompts />);
    expect(screen.queryByText('Sign in again')).toBeNull();
  });

  it('says nothing when there is no problem', async () => {
    await show(fake({ signedIn: true, user }), <AccountPrompts />);
    expect(screen.queryByText('Sign in again')).toBeNull();
  });
});

describe('AccountSection after the sign-in ran out and the app restarted', () => {
  it('says why it is signed out', async () => {
    mockTiedTo = 'u';
    await show(fake(), <AccountSection />);
    expect(screen.getByText(/Your sign-in has run out/)).toBeTruthy();
  });
});

describe('DeleteAccountScreen', () => {
  it('says a Google Play subscription is not cancelled, when there is one', async () => {
    await show(
      fake({ signedIn: true, user }),
      <BillingContext.Provider value={{ ...NO_BILLING, available: true, subscribed: true }}>
        <DeleteAccountScreen />
      </BillingContext.Provider>,
    );
    expect(screen.getByText(/does not cancel a Google Play subscription/)).toBeTruthy();
    expect(screen.getByLabelText('Open Google Play subscriptions')).toBeTruthy();
  });

  it('shows the warning while it is not yet known whether there is a subscription', async () => {
    await show(
      fake({ signedIn: true, user }),
      <BillingContext.Provider value={{ ...NO_BILLING, available: true, ready: false }}>
        <DeleteAccountScreen />
      </BillingContext.Provider>,
    );
    expect(screen.getByText(/does not cancel a Google Play subscription/)).toBeTruthy();
  });

  it('leaves the subscription warning out when there is no subscription', async () => {
    await show(fake({ signedIn: true, user }), <DeleteAccountScreen />);
    expect(screen.queryByText(/Google Play/)).toBeNull();
  });

  it('needs the password before it asks', async () => {
    const account = fake({ signedIn: true, user });
    await show(account, <DeleteAccountScreen />);
    await press('Delete account');
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(account.deleteAccount).not.toHaveBeenCalled();
  });

  it('asks once more, and deletes only when sure', async () => {
    const account = fake({ signedIn: true, user });
    await show(account, <DeleteAccountScreen />);
    await type('Password', 'secret');
    await press('Delete account');
    expect(await screen.findByText('Delete your account?')).toBeTruthy();
    expect(account.deleteAccount).not.toHaveBeenCalled();
    await fireEvent.press(screen.getAllByLabelText('Delete account')[1] as never);
    await waitFor(() => expect(account.deleteAccount).toHaveBeenCalledWith('secret'));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it('says plainly when the password is wrong', async () => {
    const account = fake({
      signedIn: true,
      user,
      deleteAccount: jest.fn(async () => {
        throw new ApiRequestError('invalid_credentials', 'x');
      }),
    });
    await show(account, <DeleteAccountScreen />);
    await type('Password', 'nope');
    await press('Delete account');
    await fireEvent.press((await screen.findAllByLabelText('Delete account'))[1] as never);
    expect(await screen.findByText('That password does not match.')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('warns that entries which never reached the server go too', async () => {
    await show(
      fake({ signedIn: true, user, counts: { stuck: 0, unsynced: 2 } }),
      <DeleteAccountScreen />,
    );
    await type('Password', 'secret');
    await press('Delete account');
    expect(
      await screen.findByText(/2 entries that never reached the server will be lost too/),
    ).toBeTruthy();
  });

  it('says when the phone could not be cleared', async () => {
    const account = fake({
      signedIn: true,
      user,
      deleteAccount: jest.fn(async () => {
        throw new PhoneNotWipedError();
      }),
    });
    await show(account, <DeleteAccountScreen />);
    await type('Password', 'secret');
    await press('Delete account');
    await fireEvent.press((await screen.findAllByLabelText('Delete account'))[1] as never);
    expect(await screen.findByText(/some of your data is still on this phone/)).toBeTruthy();
  });
});

describe('DeleteAccountScreen when signed out', () => {
  it('asks to sign in first, and can be closed', async () => {
    await show(fake({ signedIn: false }), <DeleteAccountScreen />);
    expect(screen.getByText(/You are not signed in/)).toBeTruthy();
    await press('Close');
    expect(router.back).toHaveBeenCalled();
  });
});

describe('DeleteAccountScreen opened on its own', () => {
  it('goes home when there is nothing to go back to', async () => {
    jest.mocked(router.canGoBack).mockReturnValueOnce(false);
    await show(fake({ signedIn: false }), <DeleteAccountScreen />);
    await press('Close');
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});

describe('AccountSection delete', () => {
  it('opens the delete screen', async () => {
    await show(fake({ signedIn: true, user }), <AccountSection />);
    await press('Delete account');
    expect(router.push).toHaveBeenCalledWith('/delete-account');
  });
});
