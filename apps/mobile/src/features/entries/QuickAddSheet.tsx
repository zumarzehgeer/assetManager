/**
 * Quick add (plan section 10): type an amount, tap what it was for, done. Two actions, with
 * Undo instead of a confirmation. What it was for sits right under the keypad; the date and
 * note are folded away, and one of the last entries can fill the form again.
 */
import {
  addDays,
  isCounted,
  formatDay,
  parseRupeesToPaise,
  spokenINR,
  type DateString,
  type EntryKind,
} from '@asset-manager/core';
import { CalendarDays } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, View, type ScrollViewInstance } from 'react-native';

import { useEntriesSince } from '@/db';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  AmountKeypad,
  Chip,
  DateField,
  keypadText,
  LedgerRow,
  Money,
  SAVE_FAILED,
  SegmentedControl,
  Sheet,
  Text,
  TextField,
  useAction,
} from '@/ui';

import {
  describeEntry,
  kindLabel,
  KINDS,
  linkedId,
  linksFor,
  moneyKind,
  recentFirst,
  savedText,
  targetsFor,
} from './model';
import type { ListedEntry, Target } from './model';
import { TargetPicker } from './TargetPicker';
import { useAddEntry } from './useAddEntry';
import { useLookup } from './useLookup';

/** How far back "recently used" looks. */
const RECENT_DAYS = 90;
const LAST_SHOWN = 5;

export interface QuickAddSheetProps {
  visible: boolean;
  onClose: () => void;
  /** The day a new entry starts on, if not today. */
  startDate?: DateString;
  /** Where to go when there is nothing to pick for a kind of entry. */
  onSetUp?: (kind: EntryKind) => void;
}

export function QuickAddSheet({ visible, onClose, startDate, onSetUp }: QuickAddSheetProps) {
  const scroll = useRef<ScrollViewInstance>(null);
  return (
    <Sheet visible={visible} onClose={onClose} scrollRef={scroll}>
      {/* Mounted only while open, so every visit starts empty. */}
      {visible ? (
        <QuickAddForm
          onSaved={onClose}
          startDate={startDate}
          onSetUp={
            onSetUp &&
            ((kind) => {
              onClose();
              onSetUp(kind);
            })
          }
          onFilled={() => scroll.current?.scrollTo({ y: 0 })}
        />
      ) : null}
    </Sheet>
  );
}

export interface QuickAddFormProps {
  onSaved: () => void;
  startDate?: DateString;
  /** The form was just filled from below, so its top should be in view. */
  onFilled?: () => void;
  onSetUp?: (kind: EntryKind) => void;
}

export function QuickAddForm({ onSaved, startDate, onFilled, onSetUp }: QuickAddFormProps) {
  const { spacing } = useTheme();
  const add = useAddEntry();
  const today = useToday();
  const lookup = useLookup();
  const recent = useEntriesSince(addDays(today, -RECENT_DAYS));
  const [kind, setKind] = useState<EntryKind>('expense');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(startDate ?? today);
  // Open from the start for another day, so it is seen before saving.
  const [detailed, setDetailed] = useState(date !== today);
  /** What the entry being repeated was for. */
  const [repeating, setRepeating] = useState<string | null>(null);
  const [problem, setProblem] = useState<string>();
  const run = useAction({ once: true, onError: () => setProblem(SAVE_FAILED) });

  const save = (target: Target) => {
    const amountPaise = parseRupeesToPaise(amount);
    if (!amountPaise) return setProblem('Type an amount first.');
    void run(() =>
      add(
        {
          ...linksFor(target),
          kind,
          amountPaise,
          date,
          status: 'confirmed',
          recurringRuleId: null,
          note: note.trim() || null,
        },
        savedText(
          kindLabel(kind),
          lookup?.liabilities.find((l) => l.id === linksFor(target).liabilityId)?.balanceAsOf,
          date,
          today,
        ),
        onSaved,
      ),
    );
  };

  const fill = (e: ListedEntry) => {
    setKind(e.kind);
    setAmount(keypadText(e.amountPaise));
    setNote(e.note ?? '');
    setRepeating(linkedId(e));
    setProblem(undefined);
    onFilled?.();
  };

  // Not what is still to be confirmed, or was skipped: that money hasn't moved.
  const last = (recent ?? []).filter(isCounted).slice(0, LAST_SHOWN);
  const targets = lookup ? recentFirst(targetsFor(kind, lookup), recent ?? []) : [];

  const repeatTarget = targets.find((t) => t.id === repeating);

  return (
    <View style={{ gap: spacing.lg }}>
      <SegmentedControl
        segments={KINDS}
        value={kind}
        onChange={(next) => {
          setKind(next);
          setRepeating(null);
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
      {repeatTarget && !problem ? (
        <Text color="textMuted" accessibilityLiveRegion="polite">
          Tap {repeatTarget.label} to save it.
        </Text>
      ) : null}
      {lookup ? (
        <TargetPicker
          key={kind}
          kind={kind}
          targets={targets}
          selectedId={repeating}
          onPick={save}
          onSetUp={onSetUp && (() => onSetUp(kind))}
        />
      ) : null}
      {detailed ? (
        <>
          <TextField label="Note (optional)" value={note} onChangeText={setNote} maxLength={500} />
          <DateField value={date} today={today} onChange={setDate} />
        </>
      ) : (
        <View style={{ alignItems: 'flex-start' }}>
          <Chip
            label={`${formatDay(date, today)}, ${note.trim() || 'add note'}`}
            icon={CalendarDays}
            onPress={() => setDetailed(true)}
          />
        </View>
      )}
      {lookup && last.length > 0 ? (
        <View>
          <Text variant="label" color="textMuted">
            Last entries. Tap one to use it again.
          </Text>
          {last.map((e) => {
            const { title } = describeEntry(e, lookup);
            return (
              <Pressable
                key={e.id}
                onPress={() => fill(e)}
                accessibilityRole="button"
                accessibilityLabel={`Use again: ${title}, ${spokenINR(e.amountPaise)}, ${formatDay(e.date, today)}`}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <LedgerRow
                  label={title}
                  note={formatDay(e.date, today)}
                  value={<Money paise={e.amountPaise} kind={moneyKind(e.kind)} />}
                  ruled
                />
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
