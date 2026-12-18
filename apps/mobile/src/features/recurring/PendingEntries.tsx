/** Repeating entries that are due: one tap confirms or skips each (plan section 10). */
import { formatDay, spokenINR, type Entry } from '@asset-manager/core';
import { Bell } from 'lucide-react-native';
import { View } from 'react-native';

import { getWrites, useCashSnapshots, usePendingEntries } from '@/db';
import { describeEntry, kindLabel, moneyKind, savedText, useLookup } from '@/features/entries';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import { Button, Card, Highlight, ListRow, Money, useAction, useToast } from '@/ui';

export interface PendingEntriesProps {
  /** Change the amount or date before confirming. */
  onOpen: (id: string) => void;
}

/** Nothing at all when nothing is waiting. */
export function PendingEntries({ onOpen }: PendingEntriesProps) {
  const { colors, spacing } = useTheme();
  const today = useToday();
  const pending = usePendingEntries();
  const lookup = useLookup();
  const snapshot = useCashSnapshots()?.[0];
  const run = useAction();
  const toast = useToast();

  if (!pending || !lookup || pending.length === 0) return null;

  const decide = (entry: Entry, status: 'confirmed' | 'skipped') =>
    void run(async () => {
      const { id, date, liabilityId } = entry;
      const { title } = describeEntry(entry, lookup);
      await getWrites().update('entries', id, { status });
      const loan = lookup.liabilities.find((l) => l.id === liabilityId);
      // A balance typed in since it fell due, for the loan or for cash, already counts it.
      const coveredBy =
        loan?.balanceAsOf && date <= loan.balanceAsOf
          ? loan.balanceAsOf
          : snapshot && date < snapshot.date
            ? snapshot.date
            : undefined;
      toast.show({
        message:
          status === 'skipped'
            ? `${title} skipped`
            : savedText(title, coveredBy, date, today, 'confirmed'),
        actionLabel: 'Undo',
        onAction: () => void run(() => getWrites().update('entries', id, { status: 'pending' })),
      });
    });

  return (
    <View style={{ gap: spacing.sm }}>
      <Highlight
        icon={Bell}
        label={pending.length === 1 ? '1 entry to confirm' : `${pending.length} entries to confirm`}
        detail="Did these happen?"
      />
      <Card flush>
        {pending.map((entry, i) => {
          const { title, icon } = describeEntry(entry, lookup);
          const what = `${title}, ${spokenINR(entry.amountPaise)}`;
          return (
            <View
              key={entry.id}
              style={{
                borderBottomWidth: i < pending.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}
            >
              <ListRow
                icon={icon}
                title={title}
                subtitle={`${kindLabel(entry.kind)}, due ${formatDay(entry.date, today)}`}
                trailing={<Money paise={entry.amountPaise} kind={moneyKind(entry.kind)} />}
                onPress={() => onOpen(entry.id)}
              />
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                  gap: spacing.sm,
                  paddingHorizontal: spacing.lg,
                  paddingBottom: spacing.md,
                }}
              >
                <Button
                  label="Skip"
                  variant="ghost"
                  accessibilityLabel={`Skip ${what}`}
                  onPress={() => decide(entry, 'skipped')}
                />
                <Button
                  label="Confirm"
                  variant="secondary"
                  accessibilityLabel={`Confirm ${what}`}
                  onPress={() => decide(entry, 'confirmed')}
                />
              </View>
            </View>
          );
        })}
      </Card>
    </View>
  );
}
