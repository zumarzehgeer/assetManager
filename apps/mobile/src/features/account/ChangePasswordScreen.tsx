import { changePasswordRequestSchema } from '@asset-manager/contracts';
import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Screen, Text, TextField, useToast } from '@/ui';

import { useAccount } from './account';
import { formErrors, PASSWORD_HINT } from './fields';
import { Failure, useAttempt } from './useAttempt';

/** Only the current password can be wrong here. */
const WORDS = { invalid_credentials: 'That is not your current password.' };

/** Back to where it was opened from, or home if it was opened on its own. */
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function ChangePasswordScreen() {
  const account = useAccount();
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState<ReturnType<typeof formErrors>>(null);
  const { busy, failure, attempt } = useAttempt();

  const change = () => {
    const found = formErrors(changePasswordRequestSchema, { currentPassword, newPassword });
    setErrors(found);
    if (found) return;
    void attempt(async () => {
      await account.changePassword(currentPassword, newPassword);
      toast.show({ message: 'Password changed' });
      close();
    }, WORDS);
  };

  if (!account.signedIn) {
    return (
      <Screen>
        <Text variant="heading">Change your password</Text>
        <Text>You are not signed in. Sign in from Settings to change your password.</Text>
        <Button label="Close" onPress={close} fullWidth />
      </Screen>
    );
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text variant="heading">Change your password</Text>
      <Text color="textMuted">Your other phones are signed out and need the new password.</Text>
      <TextField
        label="Current password"
        value={currentPassword}
        onChangeText={setCurrentPassword}
        error={errors?.currentPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <TextField
        label="New password"
        value={newPassword}
        onChangeText={setNewPassword}
        error={errors?.newPassword}
        hint={PASSWORD_HINT}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
      />
      <Failure message={failure} />
      <Button label="Change password" onPress={change} loading={busy} fullWidth />
    </Screen>
  );
}
