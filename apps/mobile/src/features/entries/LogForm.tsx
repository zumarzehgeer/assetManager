/**
 * Logging against something already chosen (an asset, a loan): the amount, the date and a
 * note, with a button to save.
 */
import {
  parseRupeesToPaise,
  type DateString,
  type EntryKind,
  type Paise,
} from '@asset-manager/core';
import { useState } from 'react';
import { View } from 'react-native';

import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  AmountKeypad,
  Button,
  DateField,
  keypadText,
  SAVE_FAILED,
  Text,
  TextField,
  useAction,
} from '@/ui';

import { linksFor } from './model';
import { useAddEntry } from './useAddEntry';

export interface LogFormProps {
  /** What is being logged, which also says whether the target is an asset or a loan. */
  kind: Exclude<EntryKind, 'expense'>;
  /** The ID of the asset or loan. */
  targetId: string;
  /** Filled in to start with, such as a loan's monthly payment. */
  initialPaise?: Paise;
  saveLabel: string;
  savedMessage: (date: DateString) => string;
  onSaved: () => void;
}

export function LogForm({
  kind,
  targetId,
  initialPaise,
  saveLabel,
  savedMessage,
  onSaved,
}: LogFormProps) {
  const { spacing } = useTheme();
  const today = useToday();
  const add = useAddEntry();
  const [amount, setAmount] = useState(() =>
    initialPaise === undefined ? '' : keypadText(initialPaise),
  );
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string>();
  const run = useAction({ once: true, onError: () => setProblem(SAVE_FAILED) });

  const save = () => {
    const amountPaise = parseRupeesToPaise(amount);
    if (!amountPaise) return setProblem('Type an amount first.');
    void run(() =>
      add(
        {
          ...linksFor({
            id: targetId,
            link: kind === 'liability_payment' ? 'liabilityId' : 'assetId',
          }),
          kind,
          amountPaise,
          date,
          status: 'confirmed',
          recurringRuleId: null,
          note: note.trim() || null,
        },
        savedMessage(date),
        onSaved,
      ),
    );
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
      <DateField value={date} today={today} onChange={setDate} />
      <TextField label="Note (optional)" value={note} onChangeText={setNote} maxLength={500} />
      <Button label={saveLabel} onPress={save} fullWidth />
    </View>
  );
}
