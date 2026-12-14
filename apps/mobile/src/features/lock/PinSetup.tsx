/** Choose a PIN, typed twice, which turns the lock on. */
import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Button, SAVE_FAILED, Text, TextField, useAction } from '@/ui';

import { useAppLock } from './AppLock';
import { PIN_PATTERN } from './pin';

export function PinSetup({ onDone }: { onDone: () => void }) {
  const { spacing } = useTheme();
  const { enable } = useAppLock();
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string>();
  const run = useAction({ once: true, onError: () => setProblem(SAVE_FAILED) });

  const save = () => {
    if (!PIN_PATTERN.test(pin)) return setProblem('Use 4 to 8 digits.');
    if (pin !== again) return setProblem("The two PINs don't match.");
    void run(async () => {
      await enable(pin);
      onDone();
    });
  };

  const field = (label: string, value: string, set: (next: string) => void) => (
    <TextField
      label={label}
      value={value}
      onChangeText={(next) => {
        set(next);
        setProblem(undefined);
      }}
      keyboardType="number-pad"
      secureTextEntry
      maxLength={8}
    />
  );

  return (
    <View style={{ gap: spacing.md }}>
      <Text color="textMuted">
        You'll unlock with your fingerprint or face, or this PIN. While the lock is on, screenshots
        are blocked and the app is hidden in recent apps.
      </Text>
      {field('New PIN', pin, setPin)}
      {field('Type it again', again, setAgain)}
      {problem ? (
        <Text color="negative" accessibilityRole="alert">
          {problem}
        </Text>
      ) : null}
      <Button label="Turn on app lock" onPress={save} fullWidth />
    </View>
  );
}
