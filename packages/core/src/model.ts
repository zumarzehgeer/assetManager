/**
 * The fields the calculations need from each record (plan sections 5 and 6).
 * The full synced records, with their validation, live in `@asset-manager/contracts`
 * and are supersets of these.
 */
import type { DateString } from './dates';
import type { Paise } from './money';

export const ENTRY_KINDS = ['expense', 'income', 'asset_cost', 'liability_payment'] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

export const ENTRY_STATUSES = ['pending', 'confirmed', 'skipped'] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

export const CATEGORY_KINDS = ['expense', 'income'] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

/**
 * The built-in "Asset purchases" expense category (plan F19). Fixed on every device.
 * It counts in cash flow but is left out of the full-spending average, being a one-off.
 */
export const ASSET_PURCHASES_CATEGORY_ID = '00000000-0000-4000-8000-000000000013';

export interface Entry {
  id: string;
  kind: EntryKind;
  /** Always positive; the kind gives the sign. */
  amountPaise: Paise;
  date: DateString;
  status: EntryStatus;
  categoryId: string | null;
  assetId: string | null;
  liabilityId: string | null;
  /** UTC ISO timestamp. */
  createdAt: string;
  deletedAt: string | null;
}

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  isEssential: boolean;
  monthlyBudgetPaise: Paise | null;
  archived: boolean;
  deletedAt: string | null;
}

export interface Asset {
  id: string;
  name: string;
  currentValuePaise: Paise | null;
  purchaseCostPaise: Paise | null;
  deletedAt: string | null;
}

export interface Liability {
  id: string;
  monthlyPaymentPaise: Paise;
  /** The balance you typed in, true as of `balanceAsOf`. */
  balancePaise: Paise;
  balanceAsOf: DateString;
  endsOn: DateString | null;
  isActive: boolean;
  deletedAt: string | null;
}

export interface RecurringRule {
  kind: EntryKind;
  amountPaise: Paise;
  isReliable: boolean;
  startDate: DateString;
  isActive: boolean;
  deletedAt: string | null;
}

export interface CashSnapshot {
  amountPaise: Paise;
  date: DateString;
  createdAt: string;
  deletedAt: string | null;
}
