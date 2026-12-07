/**
 * Development only: proves the database keeps data (Phase 3 "done when"). Add a row, close
 * the app fully, open it again, and the row should still be here.
 */
import { formatDay, formatINR, localDate, monthOf } from '@asset-manager/core';

import { getWrites, OTHER_EXPENSE_CATEGORY_ID, useCategories, useEntries } from '@/db';
import { Button, Card, ListRow, Screen, SectionHeader, Text } from '@/ui';

const TEST_NOTE = 'Database check';

export function DatabaseScreen() {
  const today = localDate(new Date());
  const categories = useCategories();
  const rows = useEntries(monthOf(today))?.filter((e) => e.note === TEST_NOTE) ?? [];

  const add = () =>
    getWrites().create('entries', {
      kind: 'expense',
      amountPaise: 100,
      date: today,
      status: 'confirmed',
      categoryId: OTHER_EXPENSE_CATEGORY_ID,
      assetId: null,
      liabilityId: null,
      recurringRuleId: null,
      note: TEST_NOTE,
    });

  const removeAll = () => Promise.all(rows.map((r) => getWrites().remove('entries', r.id)));

  return (
    <Screen>
      <Text color="textMuted">
        {categories?.length ?? 0} categories in the database. Add a test row, close the app
        completely, then open it again.
      </Text>
      <Button label="Add a test row" onPress={() => void add()} fullWidth />
      <Button
        label="Remove test rows"
        variant="secondary"
        onPress={() => void removeAll()}
        disabled={rows.length === 0}
        fullWidth
      />

      <SectionHeader title={`Test rows this month: ${rows.length}`} />
      {rows.length > 0 ? (
        <Card flush>
          {rows.map((r, i) => (
            <ListRow
              key={r.id}
              title={formatINR(r.amountPaise)}
              subtitle={formatDay(r.date, today)}
              divider={i < rows.length - 1}
            />
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
