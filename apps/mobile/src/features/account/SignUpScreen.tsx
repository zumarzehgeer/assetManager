import { signupRequestSchema } from '@asset-manager/contracts';
import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Screen, Text, TextField } from '@/ui';

import { useAccount } from './account';
import { EmailField } from './EmailField';
import { formErrors, PASSWORD_HINT, PASSWORD_RULE } from './fields';
import { Failure, useAttempt } from './useAttempt';
import { useWipePrompt } from './useWipePrompt';

export function SignUpScreen() {
  const account = useAccount();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<ReturnType<typeof formErrors>>(null);
  const { busy, failure, attempt } = useAttempt();
  const wipe = useWipePrompt('/verify-email', attempt);

  const submit = () => {
    const found = formErrors(
      signupRequestSchema,
      { name, email, password },
      { password: PASSWORD_RULE },
    );
    setErrors(found);
    if (found) return;
    void attempt(async () => {
      wipe.settle(await account.signUp(name, email, password));
    });
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text variant="heading">Create an account</Text>
      <Text color="textMuted">
        An account keeps a copy of your data on our server, so it follows you to a new phone. The
        app works without one.
      </Text>
      <TextField
        label="Your name"
        value={name}
        onChangeText={setName}
        error={errors?.name}
        autoComplete="name"
      />
      <EmailField value={email} onChangeText={setEmail} error={errors?.email} />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors?.password}
        hint={PASSWORD_HINT}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Failure message={failure} />
      <Button label="Create account" onPress={submit} loading={busy} fullWidth />
      <Button
        label="I already have an account"
        variant="ghost"
        onPress={() => router.replace('/sign-in')}
      />
      {wipe.dialog}
    </Screen>
  );
}
