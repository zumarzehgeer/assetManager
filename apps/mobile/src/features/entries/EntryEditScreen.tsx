/** Change any part of an entry, or delete it (plan section 10). */
import { parseRupeesToPaise, type EntryKind } from '@asset-manager/core';
import { FileQuestion } from 'lucide-react-native';
import { useState } from 'react';

import { getWrites, useEntry } from '@/db';
import { useToday } from '@/lib';
import {
  AmountKeypad,
  Button,
  DateField,
  keypadText,
  EmptyState,
  SAVE_FAILED,
  Screen,
  SegmentedControl,
  Text,
  TextField,
  useAction,
  useToast,
} from '@/ui';

import { KINDS, linkedId, linksFor, savedText, targetsFor } from './model';
import type { ListedEntry, Lookup } from './model';
import { TargetPicker } from './TargetPicker';
import { useDeleteEntry } from './useDeleteEntry';
import { useLookup } from './useLookup';

export interface EntryEditScreenProps {
  id: string;
  /** Leave the screen, after saving or deleting. */
  onDone: () => void;
}

export function EntryEditScreen({ id, onDone }: EntryEditScreenProps) {
  const entry = useEntry(id);
  const lookup = useLookup();

  if (entry === undefined || !lookup) return <Screen>{null}</Screen>;
  if (entry === null) {
    return (
      <Screen>
        <EmptyState
          icon={FileQuestion}
          title="This entry was deleted"
          actionLabel="Go back"
          onAction={onDone}
        />
      </Screen>
    );
  }
  return <EditForm key={entry.id} entry={entry} lookup={lookup} onDone={onDone} />;
}

function EditForm({
  entry,
  lookup,
  onDone,
}: {
  entry: ListedEntry;
  lookup: Lookup;
  onDone: () => void;
}) {
  const today = useToday();
  const toast = useToast();
  const remove = useDeleteEntry();
  const [kind, setKind] = useState<EntryKind>(entry.kind);
  const [targetId, setTargetId] = useState(linkedId(entry));
  const [amount, setAmount] = useState(() => keypadText(entry.amountPaise));
  const [date, setDate] = useState(entry.date);
  const [note, setNote] = useState(entry.note ?? '');
  const [problem, setProblem] = useState<string>();
  // Saving and deleting both leave the screen, so only the first tap of either counts.
  const leave = useAction({
    once: true,
    onError: () => setProblem(SAVE_FAILED),
  });

  const targets = targetsFor(kind, lookup, linkedId(entry));
  const target = targets.find((t) => t.id === targetId);

  const save = () => {
    const amountPaise = parseRupeesToPaise(amount);
    if (!amountPaise) return setProblem('Type an amount first.');
    // A target that hasn't synced yet isn't in the list; leave the link as it is.
    const unchanged = kind === entry.kind && targetId === linkedId(entry);
    if (!target && !unchanged) return setProblem('Choose what this was for.');
    void leave(async () => {
      await getWrites().update('entries', entry.id, {
        ...(target ? linksFor(target) : {}),
        kind,
        amountPaise,
        date,
        note: note.trim() || null,
      });
      onDone();
      const loanId = target ? linksFor(target).liabilityId : entry.liabilityId;
      const loan = lookup.liabilities.find((l) => l.id === loanId);
      toast.show({ message: savedText('Entry', loan?.balanceAsOf, date, today) });
    });
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <SegmentedControl
        segments={KINDS}
        value={kind}
        onChange={(next) => {
          setKind(next);
          setTargetId(next === entry.kind ? linkedId(entry) : null);
          setProblem(undefined);
        }}
        accessibilityLabel="Kind of entry"
      />
      <AmountKeypad value={amount} onChange={setAmount} />
      <TargetPicker
        key={kind}
        kind={kind}
        targets={targets}
        selectedId={targetId}
        onPick={(t) => {
          setTargetId(t.id);
          setProblem(undefined);
        }}
      />
      <DateField value={date} today={today} onChange={setDate} />
      <TextField label="Note (optional)" value={note} onChangeText={setNote} maxLength={500} />
      {problem ? (
        <Text color="negative" accessibilityRole="alert">
          {problem}
        </Text>
      ) : null}
      <Button label="Save entry" onPress={save} fullWidth />
      <Button
        label="Delete"
        variant="destructive"
        onPress={() =>
          void leave(async () => {
            onDone();
            await remove(entry.id);
          })
        }
        fullWidth
      />
    </Screen>
  );
}
