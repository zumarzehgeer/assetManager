/** The monthly rules, with when each comes up next. */
import { formatDay, nextDueDate, spokenINR, targetStopped } from '@asset-manager/core';
import { CalendarClock, Plus } from 'lucide-react-native';

import { useRecurringRules } from '@/db';
import { dayText, describeEntry, moneyKind, useLookup } from '@/features/entries';
import { useToday } from '@/lib';
import { Button, Card, EmptyState, ListRow, Loading, Money, Screen, SectionHeader } from '@/ui';

import { PendingEntries } from './PendingEntries';

export interface RecurringScreenProps {
  onAdd: () => void;
  onEdit: (id: string) => void;
  onOpenEntry: (id: string) => void;
}

export function RecurringScreen({ onAdd, onEdit, onOpenEntry }: RecurringScreenProps) {
  const today = useToday();
  const rules = useRecurringRules();
  const lookup = useLookup();

  if (!rules || !lookup) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen>
      <PendingEntries onOpen={onOpenEntry} />
      {rules.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Nothing repeats yet"
          message="Add rent, a salary or an EMI once, and confirm it with one tap each month."
          actionLabel="Add repeating entry"
          onAction={onAdd}
        />
      ) : (
        <>
          <SectionHeader title="Every month" />
          <Card flush>
            {rules.map((rule, i) => {
              const { title, icon } = describeEntry(rule, lookup);
              const due = nextDueDate(rule, today);
              const endsOn = lookup.liabilities.find((l) => l.id === rule.liabilityId)?.endsOn;
              const stopped =
                targetStopped(rule, lookup.assets, lookup.liabilities) || (endsOn && endsOn < due);
              const next = !rule.isActive
                ? 'Paused'
                : stopped
                  ? 'Stopped'
                  : `Next ${formatDay(due, today)}`;
              return (
                <ListRow
                  key={rule.id}
                  icon={icon}
                  title={title}
                  subtitle={`${next}, ${dayText(rule.dayOfMonth)}`}
                  subtitleLines={2}
                  trailing={<Money paise={rule.amountPaise} kind={moneyKind(rule.kind)} />}
                  onPress={() => onEdit(rule.id)}
                  accessibilityLabel={`${title}, ${spokenINR(rule.amountPaise)}. ${next}`}
                  divider={i < rules.length - 1}
                />
              );
            })}
          </Card>
          <Button
            label="Add repeating entry"
            icon={Plus}
            variant="secondary"
            onPress={onAdd}
            fullWidth
          />
        </>
      )}
    </Screen>
  );
}
