/** What the entry screens need to work out, kept apart from how they look. */
import {
  formatDay,
  isCounted,
  scheduleFrom,
  signedPaise,
  sum,
  type DateString,
  type Entry,
  type EntryKind,
  type EntryStatus,
  type Paise,
} from '@asset-manager/core';
import { CreditCard, Wallet, type LucideIcon } from 'lucide-react-native';

import { categoryIcon } from '@/features/categories';

export const KINDS: { value: EntryKind; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'asset_cost', label: 'Cost' },
  { value: 'liability_payment', label: 'EMI' },
];

export const kindLabel = (kind: EntryKind): string =>
  KINDS.find((k) => k.value === kind)?.label ?? 'Entry';

/** Which pen an entry is written in: blue for money in, red for money out. */
export const moneyKind = (kind: EntryKind): 'income' | 'expense' =>
  kind === 'income' ? 'income' : 'expense';

export type ListedEntry = Entry & { note: string | null };

type Links = Pick<Entry, 'categoryId' | 'assetId' | 'liabilityId'>;

/** Everything an entry can point at. */
export interface Lookup {
  categories: readonly {
    id: string;
    name: string;
    kind: 'expense' | 'income';
    icon: string;
    archived: boolean;
  }[];
  assets: readonly { id: string; name: string; isActive: boolean }[];
  liabilities: readonly {
    id: string;
    name: string;
    isActive: boolean;
    /** The day its balance was typed in. */
    balanceAsOf?: string;
    endsOn?: string | null;
  }[];
}

/** One thing you can tap to say what an entry was for. */
export interface Target {
  id: string;
  label: string;
  icon: LucideIcon;
  link: keyof Links;
}

export const linkedId = (links: Links): string | null =>
  links.categoryId ?? links.assetId ?? links.liabilityId;

export const linksFor = (target: Pick<Target, 'id' | 'link'>): Links => ({
  categoryId: null,
  assetId: null,
  liabilityId: null,
  [target.link]: target.id,
});

/**
 * What an entry of this kind can be for. Archived categories and inactive assets and loans
 * are left out, except the one an entry being edited already uses (`keepId`).
 */
export function targetsFor(kind: EntryKind, lookup: Lookup, keepId?: string | null): Target[] {
  const categories = (of: 'expense' | 'income'): Target[] =>
    lookup.categories
      .filter((c) => c.kind === of && (!c.archived || c.id === keepId))
      .map((c) => ({ id: c.id, label: c.name, icon: categoryIcon(c.icon), link: 'categoryId' }));
  const assets: Target[] = lookup.assets
    .filter((a) => a.isActive || a.id === keepId)
    .map((a) => ({ id: a.id, label: a.name, icon: Wallet, link: 'assetId' }));
  const loans: Target[] = lookup.liabilities
    .filter((l) => l.isActive || l.id === keepId)
    .map((l) => ({ id: l.id, label: l.name, icon: CreditCard, link: 'liabilityId' }));

  switch (kind) {
    case 'expense':
      return categories('expense');
    case 'income':
      return [...assets, ...categories('income')];
    case 'asset_cost':
      return assets;
    case 'liability_payment':
      return loans;
  }
}

/** Most recently used first; the rest keep their order. `recent` is newest first. */
export function recentFirst(targets: readonly Target[], recent: readonly Links[]): Target[] {
  const rank = (target: Target) => {
    const i = recent.findIndex((entry) => linkedId(entry) === target.id);
    return i < 0 ? recent.length : i;
  };
  return [...targets].sort((a, b) => rank(a) - rank(b));
}

/** The name and icon to show for an entry. A parent that hasn't synced yet is "Unknown" (F41). */
export function describeEntry(entry: Links, lookup: Lookup): { title: string; icon: LucideIcon } {
  if (entry.categoryId !== null) {
    const category = lookup.categories.find((c) => c.id === entry.categoryId);
    return {
      title: category?.name ?? 'Unknown category',
      icon: categoryIcon(category?.icon ?? ''),
    };
  }
  if (entry.assetId !== null) {
    const asset = lookup.assets.find((a) => a.id === entry.assetId);
    return { title: asset?.name ?? 'Unknown asset', icon: Wallet };
  }
  const loan = lookup.liabilities.find((l) => l.id === entry.liabilityId);
  return { title: loan?.name ?? 'Unknown loan', icon: CreditCard };
}

export interface EntryFilter {
  /** "out" is every kind but income, as "Money out" on Home counts it. */
  kind: EntryKind | 'all' | 'out';
  categoryId: string | null;
  /** Matched against notes, ignoring case. */
  search: string;
}

export const NO_FILTER: EntryFilter = { kind: 'all', categoryId: null, search: '' };

export function filterEntries<T extends ListedEntry>(
  entries: readonly T[],
  { kind, categoryId, search }: EntryFilter,
): T[] {
  const wanted = search.trim().toLowerCase();
  return entries.filter(
    (e) =>
      (kind === 'all' || (kind === 'out' ? e.kind !== 'income' : e.kind === kind)) &&
      (categoryId === null || e.categoryId === categoryId) &&
      (wanted === '' || (e.note ?? '').toLowerCase().includes(wanted)),
  );
}

export interface Day<T> {
  date: DateString;
  /** Money in minus money out that day. */
  netPaise: Paise;
  data: T[];
}

/** Splits entries, already newest first, into days. */
export function groupByDay<T extends Entry>(entries: readonly T[]): Day<T>[] {
  const days: Day<T>[] = [];
  for (const entry of entries) {
    const last = days.at(-1);
    if (last?.date === entry.date) last.data.push(entry);
    else days.push({ date: entry.date, netPaise: 0, data: [entry] });
  }
  for (const day of days) day.netPaise = sum(day.data.filter(isCounted).map(signedPaise));
  return days;
}

/** What each category took in two months, biggest first. Rows are for `BarCompare`. */
export function spendingByCategory(
  entries: readonly Entry[],
  before: readonly Entry[],
  lookup: Lookup,
) {
  const totals = new Map<string, [Paise, Paise]>();
  [entries, before].forEach((month, i) => {
    for (const e of month) {
      if (e.kind !== 'expense' || e.categoryId === null || !isCounted(e)) continue;
      const pair = totals.get(e.categoryId) ?? [0, 0];
      pair[i] = (pair[i] ?? 0) + e.amountPaise;
      totals.set(e.categoryId, pair);
    }
  });
  return [...totals]
    .sort(([, a], [, b]) => b[0] - a[0] || b[1] - a[1])
    .map(([id, values]) => ({
      key: id,
      label: lookup.categories.find((c) => c.id === id)?.name ?? 'Unknown category',
      values,
    }));
}

/**
 * "EMI saved". Only payments dated after the day a balance was typed in come off it (plan
 * 5.6), so say when this one doesn't. `balanceAsOf` is absent for anything but a loan.
 */
export function savedText(
  what: string,
  balanceAsOf: DateString | undefined,
  date: DateString,
  today: DateString,
  done = 'saved',
): string {
  if (balanceAsOf === undefined || date > balanceAsOf) return `${what} ${done}`;
  const day = formatDay(balanceAsOf, today);
  const inSentence = day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : day;
  return `${what} ${done}. The balance from ${inSentence} already includes it`;
}

/**
 * The day of a balance typed in since `date`, for the loan or for cash, which already counts
 * an entry being confirmed only now. For `savedText`.
 */
export function coveredBy(
  date: DateString,
  loanBalanceAsOf: DateString | undefined,
  cashAsOf: DateString | undefined,
): DateString | undefined {
  if (loanBalanceAsOf && date <= loanBalanceAsOf) return loanBalanceAsOf;
  return cashAsOf && date < cashAsOf ? cashAsOf : undefined;
}

/** What the list says about an entry that isn't counted yet, or ever. */
export const STATUS_LABELS: Record<EntryStatus, string | null> = {
  confirmed: null,
  pending: 'To confirm',
  skipped: 'Skipped, not counted',
};

/** "Repeat monthly": a rule that carries on from this entry. */
export function ruleFromEntry(entry: ListedEntry, today: DateString) {
  return {
    kind: entry.kind,
    amountPaise: entry.amountPaise,
    categoryId: entry.categoryId,
    assetId: entry.assetId,
    liabilityId: entry.liabilityId,
    note: entry.note,
    frequency: 'monthly' as const,
    ...scheduleFrom(entry.date, today),
    isReliable: false,
    isActive: true,
  };
}

/** "on the 5th of each month". */
export function dayText(day: number | 'last'): string {
  if (day === 'last') return 'on the last day of each month';
  const suffix =
    day % 100 >= 11 && day % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][day % 10] ?? 'th');
  return `on the ${day}${suffix} of each month`;
}
