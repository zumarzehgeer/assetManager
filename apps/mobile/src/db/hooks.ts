/**
 * Live data for screens: each hook re-renders when its table changes. They return
 * `undefined` while the first read is still running, and throw if it fails.
 */
import type { DateString, Month } from '@asset-manager/core';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo, useState } from 'react';

import { getDb } from './client';
import {
  assetEntriesQuery,
  assetMonthTotalsQuery,
  assetsQuery,
  cashSnapshotsQuery,
  categoriesQuery,
  entriesInMonthQuery,
  entriesSinceQuery,
  entryQuery,
  firstHistoryDateQuery,
  liabilitiesQuery,
  linkedEntryQuery,
  liabilityPaymentsQuery,
  pendingEntriesQuery,
  recurringRulesQuery,
  settingQuery,
  toMonthlyNets,
} from './queries';
import type { SettingKey } from './settings';

type LiveSource = Parameters<typeof useLiveQuery>[0];

/** `key` names what the query asks for, such as the month. */
function useRows<T extends LiveSource>(query: T, key = '') {
  const { data, error, updatedAt } = useLiveQuery(query, [key]);
  // Drizzle keeps the old rows after the query changes, until the new ones arrive.
  const [asked, setAsked] = useState<{ key: string; stale?: unknown }>({ key });
  if (asked.key !== key) setAsked({ key, stale: data });
  if (error) throw error;
  const stale = asked.key === key ? asked.stale : data;
  return updatedAt && data !== stale ? (data as Awaited<T>) : undefined;
}

export const useCategories = () => useRows(categoriesQuery(getDb()));
export const useAssets = () => useRows(assetsQuery(getDb()));
export const useLiabilities = () => useRows(liabilitiesQuery(getDb()));
export const useRecurringRules = () => useRows(recurringRulesQuery(getDb()));
export const useCashSnapshots = () => useRows(cashSnapshotsQuery(getDb()));

export const useEntries = (month: Month) => useRows(entriesInMonthQuery(getDb(), month), month);

export const useEntriesSince = (from: DateString) =>
  useRows(entriesSinceQuery(getDb(), from), from);

export const useAssetEntries = (id: string) => useRows(assetEntriesQuery(getDb(), id), id);

export const usePendingEntries = () => useRows(pendingEntriesQuery(getDb()));

export const useLiabilityPayments = () => useRows(liabilityPaymentsQuery(getDb()));

/** `null` if it has never been set. */
export function useSetting(key: SettingKey) {
  const rows = useRows(settingQuery(getDb(), key), key);
  return rows && (rows[0]?.value ?? null);
}

/** `null` if there is no such entry, or it was deleted. */
export function useEntry(id: string) {
  const rows = useRows(entryQuery(getDb(), id), id);
  return rows && (rows[0] ?? null);
}

/** Whether any entry points at this asset or loan. */
export function useHasEntries(link: 'assetId' | 'liabilityId', id: string) {
  const rows = useRows(linkedEntryQuery(getDb(), link, id), `${link}:${id}`);
  return rows && rows.length > 0;
}

/** The date your history starts, or null with no entries yet. */
export function useFirstHistoryDate() {
  const rows = useRows(firstHistoryDateQuery(getDb()));
  return rows && (rows[0]?.date ?? null);
}

export function useAssetMonthlyNets() {
  const rows = useRows(assetMonthTotalsQuery(getDb()));
  return useMemo(() => rows && toMonthlyNets(rows), [rows]);
}
