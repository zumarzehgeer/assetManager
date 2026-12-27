/** "Is it still you?", asked before the lock is changed or turned off. */
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Button, Text, TextField } from '@/ui';

import { useAppLock } from './AppLock';
import { askBiometrics, askPhoneLock, hasBiometrics } from './biometrics';
import { MAX_PIN } from './pin';
import { usePinEntry } from './usePinEntry';

export interface ConfirmIdentityProps {
  /** Why it is being asked, such as "To turn the lock off, enter your PIN." */
  reason: string;
  onConfirmed: () => void;
  onCancel: () => void;
}

export function ConfirmIdentity({ reason, onConfirmed, onCancel }: ConfirmIdentityProps) {
  const { spacing } = useTheme();
  const { matches } = useAppLock();
  const { typed, problem, waiting, change, pass } = usePinEntry(matches, onConfirmed);

  const tryBiometrics = useCallback(async () => {
    if (await askBiometrics().catch(() => false)) pass();
  }, [pass]);

  // A fingerprint is offered once, as the question appears.
  const [offer] = useState(() => tryBiometrics);
  useEffect(() => {
    void hasBiometrics()
      .catch(() => false)
      .then((has) => {
        if (has) void offer();
      });
  }, [offer]);

  return (
    <View style={{ gap: spacing.md }}>
      <Text color="textMuted">{reason}</Text>
      <TextField
        label="Current PIN"
        value={typed}
        onChangeText={change}
        editable={!waiting}
        error={problem}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={MAX_PIN}
      />
      <Button
        label="Forgot PIN?"
        variant="ghost"
        onPress={() =>
          void askPhoneLock()
            .catch(() => false)
            .then((ok) => {
              if (ok) pass();
            })
        }
      />
      <Button label="Cancel" variant="ghost" onPress={onCancel} />
    </View>
  );
}
