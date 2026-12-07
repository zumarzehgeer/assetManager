/** Builders for tests. All amounts are made up. */
import type { Asset, CashSnapshot, Category, Entry, Liability, RecurringRule } from '../model';

let next = 0;
const id = () => `id-${++next}`;

/** Rupees to paise, to keep test amounts readable. */
export const rs = (rupees: number) => rupees * 100;

export function entry(over: Partial<Entry> & Pick<Entry, 'kind' | 'amountPaise' | 'date'>): Entry {
  return {
    id: id(),
    status: 'confirmed',
    categoryId: null,
    assetId: null,
    liabilityId: null,
    createdAt: `${over.date}T10:00:00.000Z`,
    deletedAt: null,
    ...over,
  };
}

export const expense = (date: string, amountPaise: number, categoryId = 'groceries') =>
  entry({ kind: 'expense', date, amountPaise, categoryId });

export const assetIncome = (date: string, amountPaise: number, assetId = 'room') =>
  entry({ kind: 'income', date, amountPaise, assetId });

export const otherIncome = (date: string, amountPaise: number, categoryId = 'salary') =>
  entry({ kind: 'income', date, amountPaise, categoryId });

export const assetCost = (date: string, amountPaise: number, assetId = 'room') =>
  entry({ kind: 'asset_cost', date, amountPaise, assetId });

export const payment = (date: string, amountPaise: number, liabilityId = 'car') =>
  entry({ kind: 'liability_payment', date, amountPaise, liabilityId });

export function category(over: Partial<Category> & Pick<Category, 'id'>): Category {
  return {
    name: over.id,
    kind: 'expense',
    isEssential: true,
    monthlyBudgetPaise: null,
    archived: false,
    deletedAt: null,
    ...over,
  };
}

export function asset(over: Partial<Asset> = {}): Asset {
  return {
    id: 'room',
    name: 'Rented room',
    currentValuePaise: null,
    purchaseCostPaise: null,
    deletedAt: null,
    ...over,
  };
}

export function liability(over: Partial<Liability> = {}): Liability {
  return {
    id: 'car',
    monthlyPaymentPaise: rs(6_000),
    balancePaise: rs(100_000),
    balanceAsOf: '2026-01-01',
    endsOn: null,
    isActive: true,
    deletedAt: null,
    ...over,
  };
}

export function rule(over: Partial<RecurringRule> = {}): RecurringRule {
  return {
    kind: 'income',
    amountPaise: rs(8_000),
    isReliable: true,
    startDate: '2026-01-01',
    isActive: true,
    deletedAt: null,
    ...over,
  };
}

export function snapshot(over: Partial<CashSnapshot> = {}): CashSnapshot {
  return {
    amountPaise: rs(240_000),
    date: '2026-12-01',
    createdAt: '2026-12-01T09:00:00.000Z',
    deletedAt: null,
    ...over,
  };
}
