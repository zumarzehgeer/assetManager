import { Lock } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { ICON_STROKE, useTheme } from '@/theme';
import { Button, Screen, Text, TextField } from '@/ui';

import { askBiometrics, askPhoneLock, hasBiometrics } from './biometrics';

export interface LockScreenProps {
  pin: string;
  onUnlock: () => void;
  /** Turn the lock off, after a forgotten PIN. */
  onReset: () => Promise<void>;
}

export function LockScreen({ pin, onUnlock, onReset }: LockScreenProps) {
  const { colors, spacing } = useTheme();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string>();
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

  const change = (next: string) => {
    setTyped(next);
    setProblem(undefined);
    // No button to press: the right PIN opens as you finish it.
    if (pin && next === pin) onUnlock();
  };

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
          onChangeText={change}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
          error={problem}
        />
        <Button
          label="Unlock"
          onPress={() => {
            setProblem("That PIN isn't right.");
            setTyped('');
          }}
          disabled={typed.length < 4}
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
