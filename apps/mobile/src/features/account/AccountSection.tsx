/** The account part of Settings: signing in, the sync's state, and signing out. */
import { router } from 'expo-router';
import { useState } from 'react';

import { LAST_SYNCED, SYNC_ACCOUNT, SYNC_DETACHED, useSetting } from '@/db';
import { useTheme } from '@/theme';
import { Button, Card, SectionHeader, Text } from '@/ui';

import { useAccount } from './account';
import { lastSyncedText } from './lastSynced';
import { LeaveSheet } from './LeaveSheet';
import { CONFIRM_EMAIL, SIGN_IN_RAN_OUT } from './messages';
import { useToastAttempt } from './useAttempt';

export function AccountSection() {
  const account = useAccount();
  const { spacing } = useTheme();
  const lastSynced = useSetting(LAST_SYNCED);
  // Signed out, yet still tied to an account and not put aside by signing out: the sign-in ran out.
  const tiedTo = useSetting(SYNC_ACCOUNT);
  const putAside = useSetting(SYNC_DETACHED);
  const lapsed = typeof tiedTo === 'string' && putAside === null;
  /** Set while the keep-or-remove question is up. */
  const [leaving, setLeaving] = useState<'signOut' | 'accountGone' | null>(null);
  const { busy, attempt } = useToastAttempt();

  if (!account.enabled || account.signedIn === undefined) return null;

  const startSignOut = () =>
    void attempt(async () => {
      // Whatever can still be sent goes first, so wiping loses as little as possible (F27).
      await account.prepareSignOut();
      setLeaving('signOut');
    });

  // The account was deleted somewhere else: what to do with the data here is the person's call.
  const deleted = account.problem === 'account_deleted';

  return (
    <>
      <SectionHeader title="Account" />
      <Card style={{ gap: spacing.md }}>
        {account.signedIn ? (
          <>
            <Text>{account.user ? `Signed in as ${account.user.email}` : 'Signed in'}</Text>
            {account.user && !account.user.emailVerified ? (
              <>
                <Text color="textMuted">{CONFIRM_EMAIL}</Text>
                <Button
                  label="Confirm email"
                  onPress={() => router.push('/verify-email')}
                  fullWidth
                />
              </>
            ) : (
              <Text variant="caption" color="textMuted">
                {account.syncing ? 'Syncing…' : lastSyncedText(lastSynced, new Date())}
              </Text>
            )}
            {account.error && !account.problem ? (
              <Text color="warning">{account.error}</Text>
            ) : null}
            {account.counts.stuck > 0 ? (
              <Text color="warning">
                {account.counts.stuck} {account.counts.stuck === 1 ? 'entry' : 'entries'} couldn't
                sync. Edit {account.counts.stuck === 1 ? 'it' : 'them'} to try again.
              </Text>
            ) : null}
            {account.problem === 'sign_in_again' ? (
              <>
                <Text color="warning">
                  Your sign-in has run out. Your data on this phone is safe. Sign in again to carry
                  on syncing.
                </Text>
                <Button label="Sign in" onPress={() => router.push('/sign-in')} fullWidth />
              </>
            ) : null}
            {deleted ? (
              <>
                <Text color="warning">
                  This account was deleted from another device. Choose what to do with its data on
                  this phone.
                </Text>
                <Button label="Choose" onPress={() => setLeaving('accountGone')} fullWidth />
              </>
            ) : (
              <>
                <Button
                  label="Sync now"
                  variant="secondary"
                  onPress={() => void attempt(account.syncNow)}
                  loading={account.syncing}
                  fullWidth
                />
                <Button
                  label="Change password"
                  variant="ghost"
                  onPress={() => router.push('/change-password')}
                  fullWidth
                />
                <Button
                  label="Sign out"
                  variant="ghost"
                  onPress={startSignOut}
                  loading={busy}
                  fullWidth
                />
                <Button
                  label="Delete account"
                  variant="ghost"
                  onPress={() => router.push('/delete-account')}
                  fullWidth
                />
              </>
            )}
          </>
        ) : (
          <>
            {lapsed ? <Text color="warning">{SIGN_IN_RAN_OUT}</Text> : null}
            <Text>
              An account keeps a copy of your data on our server, so it follows you to a new phone.
              The app works fully without one.
            </Text>
            <Button label="Sign in" onPress={() => router.push('/sign-in')} fullWidth />
            <Button
              label="Create account"
              variant="secondary"
              onPress={() => router.push('/sign-up')}
              fullWidth
            />
          </>
        )}
      </Card>
      <LeaveSheet
        visible={leaving !== null}
        reason={leaving ?? 'signOut'}
        onClose={() => setLeaving(null)}
        onTryAgain={startSignOut}
      />
    </>
  );
}
