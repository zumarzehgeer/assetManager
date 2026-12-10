/**
 * Quick add (plan section 10): type an amount, tap what it was for, done. Two actions, with
 * Undo instead of a confirmation.
 */
import { addDays, formatDay, parseRupeesToPaise, type EntryKind } from '@asset-manager/core';
import { useState } from 'react';
import { View } from 'react-native';

import { getWrites, useEntriesSince } from '@/db';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  ACTION_FAILED,
  AmountKeypad,
  DateField,
  LedgerRow,
  Money,
  SAVE_FAILED,
  SegmentedControl,
  Sheet,
  Text,
  TextField,
  useAction,
  useToast,
} from '@/ui';

import {
  describeEntry,
  kindLabel,
  KINDS,
  linksFor,
  moneyKind,
  recentFirst,
  targetsFor,
} from './model';
import type { Target } from './model';
import { TargetPicker } from './TargetPicker';
import { useLookup } from './useLookup';

/** How far back "recently used" looks. */
const RECENT_DAYS = 90;
const LAST_SHOWN = 5;

export interface QuickAddSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function QuickAddSheet({ visible, onClose }: QuickAddSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      {/* Mounted only while open, so every visit starts empty. */}
      {visible ? <QuickAddForm onSaved={onClose} /> : null}
    </Sheet>
  );
}

export function QuickAddForm({ onSaved }: { onSaved: () => void }) {
  const { spacing } = useTheme();
  const toast = useToast();
  const today = useToday();
  const lookup = useLookup();
  const recent = useEntriesSince(addDays(today, -RECENT_DAYS));
  const [kind, setKind] = useState<EntryKind>('expense');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);
  const [problem, setProblem] = useState<string>();
  const run = useAction({ once: true, onError: () => setProblem(SAVE_FAILED) });

  const save = (target: Target) => {
    const amountPaise = parseRupeesToPaise(amount);
    if (!amountPaise) return setProblem('Type an amount first.');
    void run(async () => {
      const id = await getWrites().create('entries', {
        ...linksFor(target),
        kind,
        amountPaise,
        date,
        status: 'confirmed',
        recurringRuleId: null,
        note: note.trim() || null,
      });
      onSaved();
      toast.show({
        message: `${kindLabel(kind)} saved`,
        actionLabel: 'Undo',
        onAction: () =>
          void getWrites()
            .remove('entries', id)
            .catch(() => toast.show({ message: ACTION_FAILED })),
      });
    });
  };

  const targets = lookup ? recentFirst(targetsFor(kind, lookup), recent ?? []) : [];

  return (
    <View style={{ gap: spacing.lg }}>
      <SegmentedControl
        segments={KINDS}
        value={kind}
        onChange={(next) => {
          setKind(next);
          setProblem(undefined);
        }}
        accessibilityLabel="Kind of entry"
      />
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
      <TextField label="Note (optional)" value={note} onChangeText={setNote} maxLength={500} />
      <DateField value={date} today={today} onChange={setDate} />
      {lookup ? <TargetPicker key={kind} kind={kind} targets={targets} onPick={save} /> : null}
      {lookup && recent && recent.length > 0 ? (
        <View>
          <Text variant="label" color="textMuted">
            Last entries
          </Text>
          {recent.slice(0, LAST_SHOWN).map((e) => (
            <LedgerRow
              key={e.id}
              label={describeEntry(e, lookup).title}
              note={formatDay(e.date, today)}
              value={<Money paise={e.amountPaise} kind={moneyKind(e.kind)} />}
              ruled
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
