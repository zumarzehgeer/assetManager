import {
  entryWindowStart,
  historyStartMonth,
  runway,
  type DateString,
  type Runway,
} from '@asset-manager/core';
import { useMemo } from 'react';

import {
  useCashSnapshots,
  useCategories,
  useEntriesSince,
  useFirstHistoryDate,
  useLiabilities,
  useRecurringRules,
} from '@/db';

/** How long your cash lasts, live. `undefined` while loading. */
export function useRunway(today: DateString): Runway | undefined {
  const snapshots = useCashSnapshots();
  const categories = useCategories();
  const liabilities = useLiabilities();
  const rules = useRecurringRules();
  const firstDate = useFirstHistoryDate();
  const entries = useEntriesSince(
    entryWindowStart({
      today,
      snapshotDate: snapshots?.[0]?.date ?? null,
      balanceDates: (liabilities ?? []).filter((l) => l.isActive).map((l) => l.balanceAsOf),
    }),
  );

  return useMemo(() => {
    if (!snapshots || !categories || !liabilities || !rules || !entries) return undefined;
    if (firstDate === undefined) return undefined;
    return runway({
      snapshots,
      categories,
      liabilities,
      rules,
      entries,
      historyStart: historyStartMonth(firstDate),
      today,
    });
  }, [snapshots, categories, liabilities, rules, entries, firstDate, today]);
}
