/** Add a monthly rule, or change, pause or delete one. */
import {
  addDays,
  formatDay,
  monthOf,
  nextDueDate,
  parseRupeesToPaise,
  type DayOfMonth,
  type EntryKind,
} from '@asset-manager/core';
import { useState } from 'react';
import { View } from 'react-native';

import {
  generatedThroughKey,
  getWrites,
  setSetting,
  usePendingEntries,
  useRecurringRules,
  type SyncRecord,
} from '@/db';
import {
  KINDS,
  linkedId,
  linksFor,
  TargetPicker,
  targetsFor,
  useLookup,
  type Lookup,
} from '@/features/entries';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  AmountKeypad,
  Button,
  DeletedScreen,
  keypadText,
  Loading,
  SAVE_FAILED,
  Screen,
  SegmentedControl,
  Switch,
  Text,
  TextField,
  useAction,
  useToast,
} from '@/ui';

import { DayOfMonthPicker } from './DayOfMonthPicker';

export interface RecurringFormScreenProps {
  /** Absent when adding. */
  id?: string;
  onDone: () => void;
}

export function RecurringFormScreen({ id, onDone }: RecurringFormScreenProps) {
  const rules = useRecurringRules();
  const lookup = useLookup();

  if (!rules || !lookup) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  const rule = rules.find((r) => r.id === id);
  if (id && !rule) return <DeletedScreen what="repeating entry" onBack={onDone} />;
  return <RuleForm key={id} rule={rule} lookup={lookup} onDone={onDone} />;
}

function RuleForm({
  rule,
  lookup,
  onDone,
}: {
  rule?: SyncRecord<'recurringRules'>;
  lookup: Lookup;
  onDone: () => void;
}) {
  const today = useToday();
  const toast = useToast();
  const [kind, setKind] = useState<EntryKind>(rule?.kind ?? 'expense');
  const [targetId, setTargetId] = useState(rule ? linkedId(rule) : null);
  const [amount, setAmount] = useState(() => (rule ? keypadText(rule.amountPaise) : ''));
  const [day, setDay] = useState<DayOfMonth>(
    rule?.dayOfMonth ?? Math.min(28, Number(today.slice(8))),
  );
  const [isReliable, setReliable] = useState(rule?.isReliable ?? false);
  const [note, setNote] = useState(rule?.note ?? '');
  const [problem, setProblem] = useState<string>();
  // Every button here leaves the screen, so only the first tap counts.
  const leave = useAction({ once: true, onError: () => setProblem(SAVE_FAILED) });
  const undo = useAction();
  const { spacing } = useTheme();
  // What this rule has waiting to be confirmed follows any change to it.
  const waiting = (usePendingEntries() ?? []).filter((e) => e.recurringRuleId === rule?.id);

  const keep = rule ? linkedId(rule) : null;
  const targets = targetsFor(kind, lookup, keep);
  const target = targets.find((t) => t.id === targetId);

  const save = () => {
    const amountPaise = parseRupeesToPaise(amount);
    if (!amountPaise) return setProblem('Type an amount first.');
    const unchanged = rule && kind === rule.kind && targetId === keep;
    if (!target && !unchanged) return setProblem('Choose what this is for.');

    const values = {
      kind,
      amountPaise,
      dayOfMonth: day,
      isReliable: kind === 'income' && isReliable,
      note: note.trim() || null,
    };
    void leave(async () => {
      if (rule) {
        // Look at this month again, in case the new day has already gone by. A month the
        // rule has asked about is never asked twice.
        if (values.dayOfMonth !== rule.dayOfMonth) {
          await setSetting(generatedThroughKey(rule.id), addDays(`${monthOf(today)}-01`, -1));
        }
        const links = target
          ? linksFor(target)
          : {
              categoryId: rule.categoryId,
              assetId: rule.assetId,
              liabilityId: rule.liabilityId,
            };
        await getWrites().update('recurringRules', rule.id, { ...values, ...links });
        for (const { id } of waiting) {
          const { amountPaise, note } = values;
          await getWrites().update('entries', id, { kind, amountPaise, note, ...links });
        }
      } else if (target) {
        await getWrites().create('recurringRules', {
          ...values,
          ...linksFor(target),
          frequency: 'monthly',
          startDate: today,
          isActive: true,
        });
      }
      onDone();
      toast.show({ message: 'Repeating entry saved' });
    });
  };

  const setActive = (isActive: boolean) =>
    void leave(async () => {
      if (!rule) return;
      if (isActive) {
        // Move past the gap first, so resuming doesn't ask about the months it was paused. The
        // start date is synced, which tells your other phones the same.
        await setSetting(generatedThroughKey(rule.id), addDays(today, -1));
        const startDate = rule.startDate > today ? rule.startDate : today;
        await getWrites().update('recurringRules', rule.id, { isActive, startDate });
      } else {
        await getWrites().update('recurringRules', rule.id, { isActive });
      }
      onDone();
      toast.show({ message: isActive ? 'Resumed' : 'Paused' });
    });

  const remove = () =>
    void leave(async () => {
      if (!rule) return;
      await getWrites().remove('recurringRules', rule.id);
      for (const { id } of waiting) await getWrites().remove('entries', id);
      onDone();
      toast.show({
        message: 'Repeating entry deleted',
        actionLabel: 'Undo',
        onAction: () =>
          void undo(async () => {
            for (const { id } of waiting) await getWrites().restore('entries', id);
            await getWrites().restore('recurringRules', rule.id);
          }),
      });
    });

  const clear = () => setProblem(undefined);

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <SegmentedControl
        segments={KINDS}
        value={kind}
        onChange={(next) => {
          setKind(next);
          setTargetId(next === rule?.kind ? keep : null);
          clear();
        }}
        accessibilityLabel="Kind of entry"
      />
      <AmountKeypad
        value={amount}
        onChange={(next) => {
          setAmount(next);
          clear();
        }}
      />
      <TargetPicker
        key={kind}
        kind={kind}
        targets={targets}
        selectedId={targetId}
        onPick={(t) => {
          setTargetId(t.id);
          clear();
        }}
      />
      <View style={{ gap: spacing.xs }}>
        <DayOfMonthPicker value={day} onChange={setDay} />
        {/* Only for a new rule: an old one may already have asked about this month. */}
        {rule ? null : (
          <Text variant="caption" color="textMuted">
            {`First one: ${formatDay(
              nextDueDate({ dayOfMonth: day, startDate: today }, addDays(today, -1)),
              today,
            )}`}
          </Text>
        )}
      </View>
      {kind === 'income' ? (
        <Switch
          label="Reliable income"
          description="Counts towards how long your money lasts"
          value={isReliable}
          onValueChange={setReliable}
        />
      ) : null}
      <TextField label="Note (optional)" value={note} onChangeText={setNote} maxLength={500} />
      {problem ? (
        <Text color="negative" accessibilityRole="alert">
          {problem}
        </Text>
      ) : null}
      <Button label="Save" onPress={save} fullWidth />
      {rule ? (
        <>
          <Button
            label={rule.isActive ? 'Pause' : 'Resume'}
            variant="secondary"
            onPress={() => setActive(!rule.isActive)}
            fullWidth
          />
          <Button label="Delete" variant="destructive" onPress={remove} fullWidth />
        </>
      ) : null}
    </Screen>
  );
}
