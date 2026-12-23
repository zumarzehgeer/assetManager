import {
  BACKUP_RETENTION_DAYS,
  deleteAccountRequestSchema,
  PLAY_SUBSCRIPTIONS_URL,
  SUBSCRIPTION_NOT_CANCELLED,
} from '@asset-manager/contracts';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { useBilling } from '@/features/billing';
import { Button, ConfirmDialog, Screen, Text, TextField, useToast } from '@/ui';

import { useAccount } from './account';
import { formErrors } from './fields';
import { Failure, useAttempt } from './useAttempt';

/** This screen only asks for a password, so a wrong one is said that way. */
const WORDS = { invalid_credentials: 'That password does not match.' };

/** Back to where it was opened from, or home if it was opened on its own. */
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Asks for the password, then once more, before the account and this phone's data go (F25). */
export function DeleteAccountScreen() {
  const account = useAccount();
  const { available, ready, subscribed } = useBilling();
  // Until the saved answer has been read it is not known, and the warning is the safer thing to show.
  const mayHaveSubscription = available && (!ready || subscribed);
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<ReturnType<typeof formErrors>>(null);
  const [asking, setAsking] = useState(false);
  /** Set just before leaving, so the screen shows nothing in between. */
  const [done, setDone] = useState(false);
  const { busy, failure, attempt } = useAttempt();

  const unsynced = account.counts.unsynced;
  const lost =
    unsynced > 0
      ? ` ${unsynced} ${unsynced === 1 ? 'entry' : 'entries'} that never reached the server will be lost too.`
      : '';

  const ask = () => {
    const found = formErrors(deleteAccountRequestSchema, { password });
    setErrors(found);
    if (!found) setAsking(true);
  };

  const confirm = () => {
    setAsking(false);
    void attempt(async () => {
      await account.deleteAccount(password);
      toast.show({ message: 'Account deleted' });
      setDone(true);
      close();
    }, WORDS);
  };

  // Signed out already: by a deletion that left data behind (the message says so), or never in.
  // Not while deleting, when signing out is only the first step of finishing.
  if (done) return null;
  if (!account.signedIn && !busy) {
    return (
      <Screen>
        <Text variant="heading">{failure ? 'Account deleted' : 'Delete your account'}</Text>
        <Failure message={failure} />
        {failure ? null : (
          <Text>You are not signed in. Sign in from Settings to delete your account.</Text>
        )}
        <Button label="Close" onPress={close} fullWidth />
      </Screen>
    );
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text variant="heading">Delete your account</Text>
      <Text>
        This deletes your account and the copy of your data on our server for good. It also removes
        your data from this phone. Backups kept by our hosting provider are removed within{' '}
        {BACKUP_RETENTION_DAYS} days.
      </Text>
      {mayHaveSubscription ? (
        <>
          <Text color="warning">
            {SUBSCRIPTION_NOT_CANCELLED} Cancel your Pro subscription in Google Play first.
          </Text>
          <Button
            label="Open Google Play subscriptions"
            variant="secondary"
            onPress={() => void Linking.openURL(PLAY_SUBSCRIPTIONS_URL)}
            fullWidth
          />
        </>
      ) : null}
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors?.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <Failure message={failure} />
      <Button label="Delete account" variant="destructive" onPress={ask} loading={busy} fullWidth />
      <ConfirmDialog
        visible={asking}
        destructive
        title="Delete your account?"
        message={`This cannot be undone. Your account, its data on our server and your data on this phone will be gone.${lost}`}
        confirmLabel="Delete account"
        onConfirm={confirm}
        onCancel={() => setAsking(false)}
      />
    </Screen>
  );
}
