/** Choose a PIN, typed twice: the one that turns the lock on, or a new one for it. */
import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Button, SAVE_FAILED, Text, TextField, useAction } from '@/ui';

import { useAppLock } from './AppLock';
import { MAX_PIN, MIN_PIN, PIN_PATTERN } from './pin';

export interface PinSetupProps {
  onDone: () => void;
  /** The lock is already on, and this replaces its PIN. */
  changing?: boolean;
}

export function PinSetup({ onDone, changing = false }: PinSetupProps) {
  const { spacing } = useTheme();
  const { enable } = useAppLock();
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string>();
  const run = useAction({ once: true, onError: () => setProblem(SAVE_FAILED) });

  const save = () => {
    if (!PIN_PATTERN.test(pin)) return setProblem(`Use ${MIN_PIN} to ${MAX_PIN} digits.`);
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
      maxLength={MAX_PIN}
    />
  );

  return (
    <View style={{ gap: spacing.md }}>
      {changing ? null : (
        <Text color="textMuted">
          You'll unlock with your fingerprint or face, or this PIN. While the lock is on,
          screenshots are blocked and the app is hidden in recent apps.
        </Text>
      )}
      {field('New PIN', pin, setPin)}
      {field('Type it again', again, setAgain)}
      {problem ? (
        <Text color="negative" accessibilityRole="alert">
          {problem}
        </Text>
      ) : null}
      <Button label={changing ? 'Save new PIN' : 'Turn on app lock'} onPress={save} fullWidth />
    </View>
  );
}
