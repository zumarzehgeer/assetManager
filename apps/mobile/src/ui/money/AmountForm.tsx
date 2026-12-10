import { parseRupeesToPaise, type Paise } from '@asset-manager/core';
import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AmountKeypad } from './AmountKeypad';
import { keypadText } from './keypad';
import { Button } from '../controls/Button';
import { SAVE_FAILED, useAction } from '../feedback/useAction';
import { Text } from '../primitives/Text';

export interface AmountFormProps {
  /** The amount being changed, if there is one. */
  initialPaise?: Paise | null;
  saveLabel: string;
  /** Called with whole paise, which may be zero. Expected to close or leave the form. */
  onSave: (paise: Paise) => Promise<unknown>;
}

/** One amount and a button to save it: balances and budgets. */
export function AmountForm({ initialPaise = null, saveLabel, onSave }: AmountFormProps) {
  const { spacing } = useTheme();
  const [amount, setAmount] = useState(() =>
    initialPaise === null ? '' : keypadText(initialPaise),
  );
  const [problem, setProblem] = useState<string>();
  const run = useAction({ once: true, onError: () => setProblem(SAVE_FAILED) });

  const save = () => {
    const paise = parseRupeesToPaise(amount);
    if (paise === null) return setProblem('Type an amount first.');
    void run(() => onSave(paise));
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <AmountKeypad
        value={amount}
        onChange={(next) => {
          setAmount(next);
          setProblem(undefined);
        }}
      />
      {problem ? (
        <Text color="negative" accessibilityRole="alert">
          {problem}
        </Text>
      ) : null}
      <Button label={saveLabel} onPress={save} fullWidth />
    </View>
  );
}
