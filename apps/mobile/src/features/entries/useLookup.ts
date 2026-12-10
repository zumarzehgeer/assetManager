import { useMemo } from 'react';

import { useAssets, useCategories, useLiabilities } from '@/db';

import type { Lookup } from './model';

/** Everything entries point at, live. `undefined` until all of it has loaded. */
export function useLookup(): Lookup | undefined {
  const categories = useCategories();
  const assets = useAssets();
  const liabilities = useLiabilities();
  return useMemo(
    () => (categories && assets && liabilities ? { categories, assets, liabilities } : undefined),
    [categories, assets, liabilities],
  );
}
