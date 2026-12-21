import { loginRequestSchema } from '@asset-manager/contracts';
import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Screen, Text, TextField } from '@/ui';

import { useAccount } from './account';
import { EmailField } from './EmailField';
import { formErrors } from './fields';
import { Failure, useAttempt } from './useAttempt';
import { useWipePrompt } from './useWipePrompt';

export function SignInScreen() {
  const account = useAccount();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<ReturnType<typeof formErrors>>(null);
  const { busy, failure, attempt } = useAttempt();
  const wipe = useWipePrompt('/settings', attempt);

  const submit = () => {
    const found = formErrors(loginRequestSchema, { email, password });
    setErrors(found);
    if (found) return;
    void attempt(async () => {
      wipe.settle(await account.signIn(email, password));
    });
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text variant="heading">Sign in</Text>
      <EmailField value={email} onChangeText={setEmail} error={errors?.email} />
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
      <Button label="Sign in" onPress={submit} loading={busy} fullWidth />
      <Button
        label="Forgot password"
        variant="ghost"
        onPress={() => router.push('/reset-password')}
      />
      <Button label="Create account" variant="ghost" onPress={() => router.push('/sign-up')} />
      {wipe.dialog}
    </Screen>
  );
}
