import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Screen, Text, TextField, useToast } from '@/ui';

import { useAccount } from './account';
import { Failure, useAttempt } from './useAttempt';

export function VerifyEmailScreen() {
  const account = useAccount();
  const toast = useToast();
  const [code, setCode] = useState('');
  const { busy, failure, setFailure, attempt } = useAttempt();

  const verify = () => {
    if (!/^\d{6}$/.test(code)) return setFailure('Enter the 6-digit code.');
    void attempt(async () => {
      await account.verifyEmail(code);
      toast.show({ message: 'Email confirmed' });
      router.replace('/settings');
    });
  };

  const resend = () =>
    void attempt(async () => {
      await account.resendCode();
      toast.show({ message: 'We sent a new code' });
    });

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text variant="heading">Confirm your email</Text>
      <Text color="textMuted">
        {account.user
          ? `We sent a 6-digit code to ${account.user.email}.`
          : 'We sent a 6-digit code to your email.'}{' '}
        Your data starts syncing once it is confirmed.
      </Text>
      <TextField
        label="Code"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
      />
      <Failure message={failure} />
      <Button label="Confirm" onPress={verify} loading={busy} fullWidth />
      <Button label="Send a new code" variant="ghost" onPress={resend} />
      <Button label="Not now" variant="ghost" onPress={() => router.replace('/settings')} />
    </Screen>
  );
}
