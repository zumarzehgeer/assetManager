/** Spending by category, the shown month beside the one before (plan section 10). */
import { addMonths, formatMonth, type Month } from '@asset-manager/core';

import { useEntries } from '@/db';
import { BarCompare, Card, Text } from '@/ui';

import { spendingByCategory, type Lookup, type ListedEntry } from './model';

export interface SpendingCompareProps {
  month: Month;
  entries: readonly ListedEntry[];
  lookup: Lookup;
}

const shortName = (month: Month) => formatMonth(month).split(' ')[0] ?? '';

export function SpendingCompare({ month, entries, lookup }: SpendingCompareProps) {
  const previous = addMonths(month, -1);
  const before = useEntries(previous);
  if (!before) return null;

  const rows = spendingByCategory(entries, before, lookup);
  return (
    <Card>
      {rows.length === 0 ? (
        <Text color="textMuted">No spending in either month.</Text>
      ) : (
        <BarCompare
          series={[
            { name: shortName(month), tone: 'negative', flow: 'out' },
            { name: shortName(previous), tone: 'pencil', flow: 'out' },
          ]}
          rows={rows}
        />
      )}
    </Card>
  );
}
