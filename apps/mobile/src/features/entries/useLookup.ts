import { isActiveLiability } from '@asset-manager/core';
import { useMemo } from 'react';

import { useAssets, useCategories, useLiabilities } from '@/db';
import { useToday } from '@/lib';

import type { Lookup } from './model';

/** Everything entries point at, live. `undefined` until all of it has loaded. */
export function useLookup(): Lookup | undefined {
  const today = useToday();
  const categories = useCategories();
  const assets = useAssets();
  const liabilities = useLiabilities();
  return useMemo(() => {
    if (!categories || !assets || !liabilities) return undefined;
    return {
      categories,
      assets,
      // "Still paying" means switched on, not ended and with a balance left (F32).
      liabilities: liabilities.map((loan) => ({
        ...loan,
        isActive: isActiveLiability(loan, today),
      })),
    };
  }, [categories, assets, liabilities, today]);
}
