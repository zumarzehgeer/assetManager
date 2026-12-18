/**
 * The phone's tables (plan section 6). Column names match Postgres; property names match the
 * records in `@asset-manager/contracts`.
 *
 * No foreign keys on purpose: a sync page can deliver a child before its parent (F41).
 *
 * After changing this file, run `npm run db:generate` to write the migration.
 */
import { ASSET_TYPES } from '@asset-manager/contracts';
import { CATEGORY_KINDS, ENTRY_KINDS, ENTRY_STATUSES } from '@asset-manager/core';
import { customType, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Present on every synced table. */
const synced = () => ({
  id: text('id').primaryKey(),
  /** Null until you sign in. */
  userId: text('user_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  /** Not pushed to the server yet. */
  dirty: integer('dirty', { mode: 'boolean' }).notNull().default(true),
});

const links = () => ({
  categoryId: text('category_id'),
  assetId: text('asset_id'),
  liabilityId: text('liability_id'),
});

const bool = (name: string) => integer(name, { mode: 'boolean' }).notNull();

/** 1 to 28, or the month's last day (stored as 0). */
const dayOfMonth = customType<{ data: number | 'last'; driverData: number }>({
  dataType: () => 'integer',
  toDriver: (day) => (day === 'last' ? 0 : day),
  fromDriver: (day) => (day === 0 ? 'last' : day),
});

export const categories = sqliteTable('categories', {
  ...synced(),
  name: text('name').notNull(),
  kind: text('kind', { enum: CATEGORY_KINDS }).notNull(),
  isEssential: bool('is_essential'),
  monthlyBudgetPaise: integer('monthly_budget_paise'),
  icon: text('icon').notNull(),
  colour: text('colour').notNull(),
  sortOrder: integer('sort_order').notNull(),
  archived: bool('archived'),
});

export const assets = sqliteTable('assets', {
  ...synced(),
  name: text('name').notNull(),
  type: text('type', { enum: ASSET_TYPES }).notNull(),
  currentValuePaise: integer('current_value_paise'),
  purchaseCostPaise: integer('purchase_cost_paise'),
  acquiredOn: text('acquired_on'),
  isActive: bool('is_active'),
  note: text('note'),
});

export const liabilities = sqliteTable('liabilities', {
  ...synced(),
  name: text('name').notNull(),
  monthlyPaymentPaise: integer('monthly_payment_paise').notNull(),
  balancePaise: integer('balance_paise').notNull(),
  balanceAsOf: text('balance_as_of').notNull(),
  endsOn: text('ends_on'),
  isActive: bool('is_active'),
});

export const entries = sqliteTable(
  'entries',
  {
    ...synced(),
    kind: text('kind', { enum: ENTRY_KINDS }).notNull(),
    amountPaise: integer('amount_paise').notNull(),
    date: text('date').notNull(),
    status: text('status', { enum: ENTRY_STATUSES }).notNull(),
    ...links(),
    recurringRuleId: text('recurring_rule_id'),
    note: text('note'),
  },
  (t) => [
    index('entries_user_date').on(t.userId, t.date),
    index('entries_user_asset_date').on(t.userId, t.assetId, t.date),
    // Until sign-in every user_id is null, so the screens' queries need this one.
    index('entries_date').on(t.date),
  ],
);

export const recurringRules = sqliteTable('recurring_rules', {
  ...synced(),
  kind: text('kind', { enum: ENTRY_KINDS }).notNull(),
  amountPaise: integer('amount_paise').notNull(),
  ...links(),
  note: text('note'),
  frequency: text('frequency', { enum: ['monthly'] }).notNull(),
  dayOfMonth: dayOfMonth('day_of_month').notNull(),
  startDate: text('start_date').notNull(),
  isReliable: bool('is_reliable'),
  isActive: bool('is_active'),
});

export const cashSnapshots = sqliteTable('cash_snapshots', {
  ...synced(),
  date: text('date').notNull(),
  amountPaise: integer('amount_paise').notNull(),
  note: text('note'),
});

/** This phone only, never synced: theme, onboarding done, how far each repeating rule got, and so on. */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
