/**
 * The synced records (plan section 6). The same schemas check data on the phone and on the
 * server. `userId` is deliberately absent: the server takes it from the login token, never
 * from the request body.
 */
import {
  ASSET_PURCHASES_CATEGORY_ID,
  CATEGORY_KINDS,
  ENTRY_KINDS,
  ENTRY_STATUSES,
  isDateString,
  MAX_ENTRY_PAISE,
  type EntryKind,
} from '@asset-manager/core';
import { z } from 'zod';

import { storable } from './text';

export const ASSET_TYPES = [
  'fixed_deposit',
  'property',
  'freelance',
  'business',
  'shares',
  'equipment',
  'other',
] as const;

const id = z.uuid();
const timestamp = z.iso.datetime();
const date = z.string().refine(isDateString, 'must be a real date written as YYYY-MM-DD');
const name = storable(z.string().trim().min(1).max(80));
const note = storable(z.string().max(500)).nullable();

/** An amount of money that must be more than zero. */
const amount = z.int().positive().max(MAX_ENTRY_PAISE);
/** A balance or value, which may be zero. */
const balance = z.int().nonnegative().max(MAX_ENTRY_PAISE);

const synced = {
  id,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.nullable(),
};

interface Links {
  kind: EntryKind;
  categoryId: string | null;
  assetId: string | null;
  liabilityId: string | null;
}

/**
 * Each kind points at exactly what it needs and nothing else (plan section 6, F35):
 * expense → category; asset_cost → asset; liability_payment → liability;
 * income → an asset or a category, not both.
 */
function checkLinks({ kind, categoryId, assetId, liabilityId }: Links, ctx: z.RefinementCtx) {
  const set = [
    categoryId === null ? null : 'categoryId',
    assetId === null ? null : 'assetId',
    liabilityId === null ? null : 'liabilityId',
  ].filter((link) => link !== null);

  const allowed: Record<EntryKind, string[]> = {
    expense: ['categoryId'],
    asset_cost: ['assetId'],
    liability_payment: ['liabilityId'],
    income: ['assetId', 'categoryId'],
  };

  const [only] = set;
  if (set.length !== 1 || only === undefined || !allowed[kind].includes(only)) {
    ctx.addIssue({
      code: 'custom',
      message: `${kind} needs exactly one of: ${allowed[kind].join(', ')}`,
      path: ['kind'],
    });
  }
}

export const categorySchema = z
  .object({
    ...synced,
    name,
    kind: z.enum(CATEGORY_KINDS),
    isEssential: z.boolean(),
    monthlyBudgetPaise: balance.nullable(),
    icon: storable(z.string().min(1).max(40)),
    colour: storable(z.string().min(1).max(20)),
    sortOrder: z.int(),
    archived: z.boolean(),
  })
  .refine(
    (c) => c.id !== ASSET_PURCHASES_CATEGORY_ID || (!c.isEssential && c.deletedAt === null),
    'Asset purchases cannot be essential or deleted',
  );

export const assetSchema = z.object({
  ...synced,
  name,
  type: z.enum(ASSET_TYPES),
  currentValuePaise: balance.nullable(),
  purchaseCostPaise: balance.nullable(),
  acquiredOn: date.nullable(),
  isActive: z.boolean(),
  note,
});

export const liabilitySchema = z.object({
  ...synced,
  name,
  monthlyPaymentPaise: amount,
  balancePaise: balance,
  balanceAsOf: date,
  endsOn: date.nullable(),
  isActive: z.boolean(),
});

const links = {
  categoryId: id.nullable(),
  assetId: id.nullable(),
  liabilityId: id.nullable(),
};

export const entrySchema = z
  .object({
    ...synced,
    kind: z.enum(ENTRY_KINDS),
    amountPaise: amount,
    date,
    status: z.enum(ENTRY_STATUSES),
    ...links,
    recurringRuleId: id.nullable(),
    note,
  })
  .superRefine(checkLinks);

export const recurringRuleSchema = z
  .object({
    ...synced,
    kind: z.enum(ENTRY_KINDS),
    amountPaise: amount,
    ...links,
    note,
    frequency: z.literal('monthly'),
    /** 1 to 28, so every month has the day; or the month's last day. */
    dayOfMonth: z.union([z.int().min(1).max(28), z.literal('last')]),
    startDate: date,
    isReliable: z.boolean(),
    isActive: z.boolean(),
  })
  .superRefine(checkLinks);

export const cashSnapshotSchema = z.object({
  ...synced,
  date,
  amountPaise: balance,
  note,
});

export type CategoryRecord = z.infer<typeof categorySchema>;
export type AssetRecord = z.infer<typeof assetSchema>;
export type LiabilityRecord = z.infer<typeof liabilitySchema>;
export type EntryRecord = z.infer<typeof entrySchema>;
export type RecurringRuleRecord = z.infer<typeof recurringRuleSchema>;
export type CashSnapshotRecord = z.infer<typeof cashSnapshotSchema>;
