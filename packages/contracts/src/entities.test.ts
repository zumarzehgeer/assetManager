import {
  ASSET_PURCHASES_CATEGORY_ID,
  MAX_ENTRY_PAISE,
  type Asset,
  type CashSnapshot,
  type Category,
  type Entry,
  type Liability,
  type RecurringRule,
} from '@asset-manager/core';
import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  assetSchema,
  cashSnapshotSchema,
  categorySchema,
  entrySchema,
  liabilitySchema,
  recurringRuleSchema,
  type AssetRecord,
  type CashSnapshotRecord,
  type CategoryRecord,
  type EntryRecord,
  type LiabilityRecord,
  type RecurringRuleRecord,
} from './entities';

const ID = '01938c5e-7b2a-7cc0-8000-000000000001';
const common = {
  id: ID,
  createdAt: '2026-12-07T10:00:00.000Z',
  updatedAt: '2026-12-07T10:00:00.000Z',
  deletedAt: null,
};
const noLinks = { categoryId: null, assetId: null, liabilityId: null };
const entry = {
  ...common,
  ...noLinks,
  kind: 'expense',
  amountPaise: 45_050,
  date: '2026-12-07',
  status: 'confirmed',
  categoryId: ID,
  recurringRuleId: null,
  note: null,
};

describe('entrySchema', () => {
  it('accepts a normal expense', () => {
    expect(entrySchema.safeParse(entry).success).toBe(true);
  });

  it.each([
    ['expense', { categoryId: ID }],
    ['asset_cost', { assetId: ID }],
    ['liability_payment', { liabilityId: ID }],
    ['income', { assetId: ID }],
    ['income', { categoryId: ID }],
  ])('accepts %s with %o', (kind, link) => {
    expect(entrySchema.safeParse({ ...entry, ...noLinks, ...link, kind }).success).toBe(true);
  });

  it.each([
    ['expense', {}],
    ['expense', { assetId: ID }],
    ['expense', { categoryId: ID, assetId: ID }],
    ['asset_cost', { categoryId: ID }],
    ['liability_payment', {}],
    ['income', {}],
    ['income', { assetId: ID, categoryId: ID }],
    ['income', { liabilityId: ID }],
  ])('rejects %s with %o', (kind, link) => {
    expect(entrySchema.safeParse({ ...entry, ...noLinks, ...link, kind }).success).toBe(false);
  });

  it.each([
    ['zero', 0],
    ['negative', -1],
    ['a fraction of a paisa', 10.5],
    ['over the limit', MAX_ENTRY_PAISE + 1],
  ])('rejects an amount that is %s', (_, amountPaise) => {
    expect(entrySchema.safeParse({ ...entry, amountPaise }).success).toBe(false);
  });

  it('rejects a date that does not exist', () => {
    expect(entrySchema.safeParse({ ...entry, date: '2026-02-29' }).success).toBe(false);
  });

  it('accepts the built-in category ID', () => {
    const row = { ...entry, categoryId: ASSET_PURCHASES_CATEGORY_ID };
    expect(entrySchema.safeParse(row).success).toBe(true);
  });

  it('drops a userId sent by the client', () => {
    expect(entrySchema.parse({ ...entry, userId: 'someone-else' })).not.toHaveProperty('userId');
  });
});

describe('other records', () => {
  const rule = {
    ...common,
    ...noLinks,
    kind: 'income',
    assetId: ID,
    amountPaise: 1,
    note: null,
    frequency: 'monthly',
    dayOfMonth: 'last',
    startDate: '2026-12-01',
    isReliable: true,
    isActive: true,
  };

  it('allows a repeating rule on day 1 to 28 or the last day, with matching links', () => {
    expect(recurringRuleSchema.safeParse(rule).success).toBe(true);
    expect(recurringRuleSchema.safeParse({ ...rule, dayOfMonth: 28 }).success).toBe(true);
    expect(recurringRuleSchema.safeParse({ ...rule, dayOfMonth: 31 }).success).toBe(false);
    expect(recurringRuleSchema.safeParse({ ...rule, assetId: null }).success).toBe(false);
  });

  it('allows a zero cash balance but not a negative one', () => {
    const snapshot = { ...common, date: '2026-12-07', amountPaise: 0, note: null };
    expect(cashSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(cashSnapshotSchema.safeParse({ ...snapshot, amountPaise: -1 }).success).toBe(false);
  });

  it('requires a name', () => {
    const category = {
      ...common,
      name: '   ',
      kind: 'expense',
      isEssential: true,
      monthlyBudgetPaise: null,
      icon: 'house',
      colour: 'blue',
      sortOrder: 0,
      archived: false,
    };
    expect(categorySchema.safeParse(category).success).toBe(false);
    expect(categorySchema.safeParse({ ...category, name: 'Rent' }).success).toBe(true);
  });

  const rent = {
    ...common,
    name: 'Rent',
    kind: 'expense',
    isEssential: false,
    monthlyBudgetPaise: null,
    icon: 'house',
    colour: 'blue',
    sortOrder: 0,
    archived: false,
  };

  it('accepts a zero budget and a free (gifted) asset', () => {
    expect(categorySchema.safeParse({ ...rent, monthlyBudgetPaise: 0 }).success).toBe(true);
    const gift = {
      ...common,
      name: 'Laptop',
      type: 'equipment',
      currentValuePaise: 0,
      purchaseCostPaise: 0,
      acquiredOn: null,
      isActive: true,
      note: null,
    };
    expect(assetSchema.safeParse(gift).success).toBe(true);
  });

  it('never lets Asset purchases be deleted or made essential', () => {
    const purchases = { ...rent, id: ASSET_PURCHASES_CATEGORY_ID };
    expect(categorySchema.safeParse(purchases).success).toBe(true);
    expect(categorySchema.safeParse({ ...purchases, isEssential: true }).success).toBe(false);
    const deleted = { ...purchases, deletedAt: common.createdAt };
    expect(categorySchema.safeParse(deleted).success).toBe(false);
  });

  it('checks a loan: a payment above zero, a balance of zero or more', () => {
    const loan = {
      ...common,
      name: 'Car',
      monthlyPaymentPaise: 1,
      balancePaise: 0,
      balanceAsOf: '2026-12-01',
      endsOn: null,
      isActive: true,
    };
    expect(liabilitySchema.safeParse(loan).success).toBe(true);
    expect(liabilitySchema.safeParse({ ...loan, monthlyPaymentPaise: 0 }).success).toBe(false);
    expect(liabilitySchema.safeParse({ ...loan, balancePaise: -1 }).success).toBe(false);
  });

  it('only knows the listed asset types', () => {
    const asset = {
      ...common,
      name: 'Room',
      type: 'property',
      currentValuePaise: null,
      purchaseCostPaise: null,
      acquiredOn: null,
      isActive: true,
      note: null,
    };
    expect(assetSchema.safeParse(asset).success).toBe(true);
    expect(assetSchema.safeParse({ ...asset, type: 'crypto' }).success).toBe(false);
  });
});

describe('records fit the calculations', () => {
  it('every record can be passed straight to core (checked by the type-checker)', () => {
    expectTypeOf<EntryRecord>().toExtend<Entry>();
    expectTypeOf<CategoryRecord>().toExtend<Category>();
    expectTypeOf<AssetRecord>().toExtend<Asset>();
    expectTypeOf<LiabilityRecord>().toExtend<Liability>();
    expectTypeOf<RecurringRuleRecord>().toExtend<RecurringRule>();
    expectTypeOf<CashSnapshotRecord>().toExtend<CashSnapshot>();
  });
});
