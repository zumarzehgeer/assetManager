import { isActiveLiability } from '@asset-manager/core';
import { useMemo } from 'react';

import { useAssets, useCategories, useLiabilities, useLiabilityPayments } from '@/db';
import { useToday } from '@/lib';

import type { Lookup } from './model';

/** Everything entries point at, live. `undefined` until all of it has loaded. */
export function useLookup(): Lookup | undefined {
  const today = useToday();
  const categories = useCategories();
  const assets = useAssets();
  const liabilities = useLiabilities();
  const payments = useLiabilityPayments();
  return useMemo(() => {
    if (!categories || !assets || !liabilities || !payments) return undefined;
    return {
      categories,
      assets,
      // "Still paying" means switched on, not ended and with a balance left (F32).
      liabilities: liabilities.map((loan) => ({
        ...loan,
        isActive: isActiveLiability(loan, payments, today),
      })),
    };
  }, [categories, assets, liabilities, payments, today]);
}
