/** Which costs you can't cut, and what each takes a month (plan section 10, D8). */
import {
  addMonths,
  essentialCost,
  formatINR,
  spokenINR,
  historyStartMonth,
  monthOf,
  type EssentialItem,
  type Paise,
} from '@asset-manager/core';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { getWrites, useCategories, useEntriesSince, useFirstHistoryDate } from '@/db';
import { categoryIcon } from '@/features/categories';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  AmountForm,
  Button,
  Card,
  ListRow,
  Money,
  SAVE_FAILED,
  Screen,
  SectionHeader,
  Sheet,
  Switch,
  Text,
  useAction,
  useToast,
  Loading,
} from '@/ui';

import { canBeEssential } from './canBeEssential';

/** "Budget ₹7,000, usually ₹6,200": the two figures side by side. */
function amountsText(
  { budgetPaise, averagePaise }: EssentialItem,
  format: (paise: Paise) => string = formatINR,
): string {
  const budget = budgetPaise === null ? null : `Budget ${format(budgetPaise)}`;
  const usual = averagePaise === null ? null : `usually ${format(averagePaise)}`;
  if (budget && usual) return `${budget}, ${usual}`;
  if (budget) return budget;
  return usual ? `No budget, ${usual}` : 'Tap to add a monthly amount';
}

export interface EssentialsScreenProps {
  /** Open this one's amount straight away. */
  initialEditingId?: string;
}

export function EssentialsScreen({ initialEditingId }: EssentialsScreenProps) {
  const { colors, spacing } = useTheme();
  const month = monthOf(useToday());
  const categories = useCategories();
  const firstHistoryDate = useFirstHistoryDate();
  const entries = useEntriesSince(`${addMonths(month, -3)}-01`);
  const run = useAction();
  const [editingId, setEditingId] = useState<string | null>(initialEditingId ?? null);

  const cost = useMemo(
    () =>
      categories && entries && firstHistoryDate !== undefined
        ? essentialCost({
            // All of them: an archived one still counts in a month you paid it, as on Home.
            categories,
            entries,
            month,
            historyStart: historyStartMonth(firstHistoryDate),
          })
        : undefined,
    [categories, entries, month, firstHistoryDate],
  );

  if (!categories || !cost) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const others = categories.filter((c) => canBeEssential(c) && !c.isEssential);
  const editing = cost.items.find((item) => item.id === editingId);

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <Text color="textMuted">Your essentials cost, each month</Text>
        <Money paise={cost.totalPaise} variant="display" />
        <Text variant="caption" color="textMuted">
          Each one counts as its budget or what you usually spend, whichever is more.
        </Text>
      </View>

      {cost.items.length > 0 ? (
        <>
          <SectionHeader title="Essential" />
          <Card flush>
            {cost.items.map((item, i) => (
              <ListRow
                key={item.id}
                icon={categoryIcon(categories.find((c) => c.id === item.id)?.icon ?? '')}
                title={item.label}
                subtitle={amountsText(item)}
                accessibilityLabel={`${item.label}, ${spokenINR(item.paise)}. ${amountsText(item, spokenINR)}`}
                trailing={<Money paise={item.paise} />}
                onPress={() => setEditingId(item.id)}
                divider={i < cost.items.length - 1}
              />
            ))}
          </Card>
        </>
      ) : null}

      {others.length > 0 ? (
        <>
          <SectionHeader title="Not essential" />
          <Card flush>
            {others.map((c, i) => (
              <View
                key={c.id}
                style={{
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.sm,
                  borderBottomWidth: i < others.length - 1 ? 1 : 0,
                  borderBottomColor: colors.border,
                }}
              >
                <Switch
                  label={c.name}
                  value={false}
                  onValueChange={() =>
                    void run(() => getWrites().update('categories', c.id, { isEssential: true }))
                  }
                />
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <Sheet
        visible={editing !== undefined}
        onClose={() => setEditingId(null)}
        title={editing?.label}
      >
        {editing ? <BudgetForm item={editing} onDone={() => setEditingId(null)} /> : null}
      </Sheet>
    </Screen>
  );
}

function BudgetForm({ item, onDone }: { item: EssentialItem; onDone: () => void }) {
  const { spacing } = useTheme();
  const toast = useToast();
  const [failed, setFailed] = useState(false);
  // The sheet covers toasts, so a failure is said here.
  const run = useAction({ once: true, onError: () => setFailed(true) });

  const save = async (
    changes: { isEssential?: boolean; monthlyBudgetPaise?: Paise | null },
    message: string,
  ) => {
    setFailed(false);
    await getWrites().update('categories', item.id, changes);
    onDone();
    toast.show({ message });
  };

  return (
    <View style={{ gap: spacing.md }}>
      <Text color="textMuted">
        What it costs in a normal month.
        {item.averagePaise === null ? '' : ` You usually spend ${formatINR(item.averagePaise)}.`}
      </Text>
      <AmountForm
        initialPaise={item.budgetPaise}
        saveLabel="Save budget"
        onSave={(paise) => save({ monthlyBudgetPaise: paise }, 'Budget saved')}
      />
      {failed ? (
        <Text color="negative" accessibilityRole="alert">
          {SAVE_FAILED}
        </Text>
      ) : null}
      {item.budgetPaise === null ? null : (
        <Button
          label="Remove budget"
          variant="secondary"
          onPress={() => void run(() => save({ monthlyBudgetPaise: null }, 'Budget removed'))}
          fullWidth
        />
      )}
      <Button
        label="Remove from essentials"
        variant="secondary"
        onPress={() => void run(() => save({ isEssential: false }, 'Removed from essentials'))}
        fullWidth
      />
    </View>
  );
}
