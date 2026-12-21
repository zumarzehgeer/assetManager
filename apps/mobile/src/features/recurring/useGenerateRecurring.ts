import type { DateString } from '@asset-manager/core';
import { useEffect } from 'react';

import { generateRecurringEntries, useRecurringRules } from '@/db';
import { useAccount } from '@/features/account';
import { useToast } from '@/ui';

/**
 * Creates due entries when the app opens, when the day changes and when a rule changes. When
 * signed in it waits for the first sync, so a phone doesn't remake what another already did.
 */
export function useGenerateRecurring(today: DateString): void {
  const rules = useRecurringRules();
  const toast = useToast();
  const { waitingForFirstSync } = useAccount();

  useEffect(() => {
    if (!rules || waitingForFirstSync) return;
    generateRecurringEntries(today).catch(() =>
      toast.show({
        message: "Your repeating entries couldn't be added. Close the app and open it again.",
      }),
    );
  }, [today, rules, waitingForFirstSync, toast]);
}
