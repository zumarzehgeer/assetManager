import type { DateString } from '@asset-manager/core';
import { useEffect } from 'react';

import { generateRecurringEntries, useRecurringRules } from '@/db';
import { useToast } from '@/ui';

/** Creates due entries when the app opens, when the day changes and when a rule changes. */
export function useGenerateRecurring(today: DateString): void {
  const rules = useRecurringRules();
  const toast = useToast();

  useEffect(() => {
    if (!rules) return;
    generateRecurringEntries(today).catch(() =>
      toast.show({
        message: "Your repeating entries couldn't be added. Close the app and open it again.",
      }),
    );
  }, [today, rules, toast]);
}
