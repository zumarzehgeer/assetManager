/** Change any part of an entry, or delete it (plan section 10). */
import { parseRupeesToPaise, type EntryKind } from '@asset-manager/core';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { getWrites, useCashSnapshots, useEntry, useRecurringRules } from '@/db';
import { useToday } from '@/lib';
import {
  AmountKeypad,
  Button,
  DateField,
  keypadText,
  DeletedScreen,
  Loading,
  SAVE_FAILED,
  Screen,
  SegmentedControl,
  Text,
  TextField,
  useAction,
  useToast,
} from '@/ui';

import {
  coveredBy,
  dayText,
  KINDS,
  linkedId,
  linksFor,
  ruleFromEntry,
  savedText,
  STATUS_LABELS,
  targetsFor,
} from './model';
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

  if (entry === undefined || !lookup) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (entry === null) return <DeletedScreen what="entry" onBack={onDone} />;
  return <EditForm key={entry.id} entry={entry} lookup={lookup} onDone={onDone} />;
}

function EditForm({
  entry,
  lookup,
  onDone,
}: {
  entry: ListedEntry & { recurringRuleId: string | null };
  lookup: Lookup;
  onDone: () => void;
}) {
  const today = useToday();
  const toast = useToast();
  const remove = useDeleteEntry();
  const snapshot = useCashSnapshots()?.[0];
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

  const save = (confirm: boolean) => {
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
        ...(confirm ? { status: 'confirmed' as const } : {}),
      });
      onDone();
      const loanId = target ? linksFor(target).liabilityId : entry.liabilityId;
      const loan = lookup.liabilities.find((l) => l.id === loanId);
      const balanceDay = confirm
        ? coveredBy(date, loan?.balanceAsOf, snapshot?.date)
        : loan?.balanceAsOf;
      const done = confirm ? 'confirmed' : 'saved';
      toast.show({ message: savedText('Entry', balanceDay, date, today, done) });
    });
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      {STATUS_LABELS[entry.status] ? (
        <Text color="textMuted">{STATUS_LABELS[entry.status]}</Text>
      ) : null}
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
      {/* Editing a pending entry is answering it; a skipped one stays skipped unless you say. */}
      {entry.status === 'pending' ? null : (
        <Button label="Save entry" onPress={() => save(false)} fullWidth />
      )}
      {entry.status === 'confirmed' ? null : (
        <Button
          label="Save and confirm"
          variant={entry.status === 'pending' ? 'primary' : 'secondary'}
          onPress={() => save(true)}
          fullWidth
        />
      )}
      {entry.status === 'confirmed' ? <Repeat entry={entry} /> : null}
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

/** Offers to repeat the entry as it was last saved, or says that it already does. */
function Repeat({ entry }: { entry: ListedEntry & { recurringRuleId: string | null } }) {
  const toast = useToast();
  const rules = useRecurringRules();
  const run = useAction({ once: true });
  const today = useToday();
  /** Kept if the second step fails, so trying again doesn't make a second rule. */
  const made = useRef<string>(undefined);
  if (!rules) return null;

  const rule = rules.find((r) => r.id === entry.recurringRuleId);
  if (rule) {
    return (
      <View>
        <Text color="textMuted">
          Repeats {dayText(rule.dayOfMonth)}. Change it under Recurring.
        </Text>
      </View>
    );
  }

  const repeat = async () => {
    const values = ruleFromEntry(entry, today);
    made.current ??= await getWrites().create('recurringRules', values);
    await getWrites().update('entries', entry.id, { recurringRuleId: made.current });
    toast.show({ message: `Repeats ${dayText(values.dayOfMonth)}` });
  };

  return (
    <Button label="Repeat monthly" variant="secondary" onPress={() => void run(repeat)} fullWidth />
  );
}
