import { passwordResetConfirmSchema, passwordResetRequestSchema } from '@asset-manager/contracts';
import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Screen, Text, TextField, useToast } from '@/ui';

import { useAccount } from './account';
import { EmailField } from './EmailField';
import { formErrors, PASSWORD_HINT } from './fields';
import { Failure, useAttempt } from './useAttempt';

/** Two steps: ask for a code, then use it. */
export function ResetPasswordScreen() {
  const account = useAccount();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState<ReturnType<typeof formErrors>>(null);
  const { busy, failure, setFailure, attempt } = useAttempt();

  const request = () => {
    const found = formErrors(passwordResetRequestSchema, { email });
    setErrors(found);
    if (found) return;
    void attempt(async () => {
      await account.requestReset(email);
      if (sent) toast.show({ message: 'We sent a new code' });
      setSent(true);
      setCode('');
    });
  };

  const changeEmail = () => {
    setSent(false);
    setCode('');
    setErrors(null);
    setFailure(null);
  };

  const confirm = () => {
    const found = formErrors(passwordResetConfirmSchema, { email, code, newPassword });
    setErrors(found);
    if (found) return;
    void attempt(async () => {
      await account.confirmReset(email, code, newPassword);
      toast.show({ message: 'Password changed. Sign in with it.' });
      router.replace('/sign-in');
    });
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text variant="heading">Reset your password</Text>
      <EmailField value={email} onChangeText={setEmail} error={errors?.email} editable={!sent} />
      {sent ? (
        <>
          <Text color="textMuted">
            If that email has an account, we sent a 6-digit code to it. It works for a short time.
          </Text>
          <TextField
            label="Code"
            value={code}
            onChangeText={setCode}
            error={errors?.code}
            keyboardType="number-pad"
            maxLength={6}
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
        </>
      ) : null}
      <Failure message={failure} />
      <Button
        label={sent ? 'Change password' : 'Send a code'}
        onPress={sent ? confirm : request}
        loading={busy}
        fullWidth
      />
      {sent ? (
        <>
          <Button label="Send a new code" variant="ghost" onPress={request} disabled={busy} />
          <Button label="Use another email" variant="ghost" onPress={changeEmail} disabled={busy} />
        </>
      ) : null}
    </Screen>
  );
}
