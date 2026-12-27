import { Lock } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { ICON_STROKE, useTheme } from '@/theme';
import { Button, Screen, Text, TextField } from '@/ui';

import { askBiometrics, askPhoneLock, hasBiometrics } from './biometrics';
import { MAX_PIN, MIN_PIN } from './pin';
import { usePinEntry } from './usePinEntry';

export interface LockScreenProps {
  /** Whether this is the PIN that is set. */
  matches: (pin: string) => boolean;
  onUnlock: () => void;
  /** Turn the lock off, after a forgotten PIN. */
  onReset: () => Promise<void>;
}

export function LockScreen({ matches, onUnlock, onReset }: LockScreenProps) {
  const { colors, spacing } = useTheme();
  const entry = usePinEntry(matches, onUnlock);
  const { typed, problem, setProblem, waiting } = entry;
  const [canUseBiometrics, setCanUseBiometrics] = useState(false);

  const tryBiometrics = useCallback(async () => {
    // Cancelling or failing just leaves the PIN to type.
    if (await askBiometrics().catch(() => false)) onUnlock();
  }, [onUnlock]);

  // Offered once, as the screen appears.
  const [offer] = useState(() => tryBiometrics);
  useEffect(() => {
    void hasBiometrics()
      .catch(() => false)
      .then((has) => {
        setCanUseBiometrics(has);
        if (has) void offer();
      });
  }, [offer]);

  const forgot = async () => {
    const ok = await askPhoneLock().catch(() => false);
    if (!ok) {
      return setProblem(
        "Unlock with your phone's screen lock to reset the PIN. No screen lock? Set one in your phone's settings first.",
      );
    }
    await onReset().catch(() => setProblem("That didn't work. Try again."));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen
        contentContainerStyle={{ gap: spacing.lg, paddingTop: spacing.xxxl * 2 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <Lock size={32} strokeWidth={ICON_STROKE} color={colors.accent} />
          <Text variant="title">Asset Manager is locked</Text>
        </View>
        <TextField
          label="PIN"
          value={typed}
          onChangeText={entry.change}
          editable={!waiting}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={MAX_PIN}
          error={problem}
        />
        <Button
          label="Unlock"
          onPress={entry.submit}
          disabled={waiting || typed.length < MIN_PIN}
          fullWidth
        />
        {canUseBiometrics ? (
          <Button
            label="Use fingerprint or face"
            variant="secondary"
            onPress={() => void tryBiometrics()}
            fullWidth
          />
        ) : null}
        <Button label="Forgot PIN?" variant="ghost" onPress={() => void forgot()} fullWidth />
      </Screen>
    </View>
  );
}
