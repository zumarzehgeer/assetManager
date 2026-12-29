/**
 * The server's tables (plan section 6). The synced ones mirror the phone's, with the owner in
 * every primary and foreign key, so one person can never reach another's rows even with a
 * forged ID. The checks repeat the Zod schemas in `@asset-manager/contracts`.
 *
 * After changing this file, run `npm run db:generate`. The foreign keys between synced
 * tables are made deferrable in a hand-written migration, which Drizzle can't express: a new
 * one needs a line there too (the schema test fails without it).
 */
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

/** One counter for every synced table; a pull asks for everything above what it has (F18). */
export const serverVersion = pgSequence('server_version');

/**
 * One row, naming this database to the phones (see `identity.ts`). The backup leaves the row
 * out, so a restored database names itself anew and phones know to send everything again.
 */
export const databaseIdentity = pgTable(
  'database_identity',
  {
    onlyRow: boolean('only_row').primaryKey().default(true),
    id: uuid('id').notNull().defaultRandom(),
  },
  (t) => [check('database_identity_one_row', sql`${t.onlyRow}`)],
);

const time = (name: string) => timestamp(name, { withTimezone: true, mode: 'string' });
const money = (name: string) => bigint(name, { mode: 'number' });
const day = (name: string) => date(name, { mode: 'string' });

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    emailVerifiedAt: time('email_verified_at'),
    passwordHash: text('password_hash').notNull(),
    name: text('name').notNull(),
    createdAt: time('created_at').notNull().defaultNow(),
    /** The highest version among purged deletes: a phone behind it must start again (F22). */
    purgedVersion: bigint('purged_version', { mode: 'number' }).notNull().default(0),
  },
  (t) => [
    uniqueIndex('users_email').on(t.email),
    check('users_email_lowercase', sql`${t.email} = lower(${t.email})`),
  ],
);

/** Deleting a user deletes everything of theirs at once (plan section 8). */
const owner = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: owner(),
    tokenHash: text('token_hash').notNull(),
    deviceName: text('device_name'),
    expiresAt: time('expires_at').notNull(),
    revokedAt: time('revoked_at'),
    replacedBy: uuid('replaced_by'),
    rotatedAt: time('rotated_at'),
  },
  (t) => [
    uniqueIndex('refresh_tokens_hash').on(t.tokenHash),
    index('refresh_tokens_user').on(t.userId),
  ],
);

export const emailCodes = pgTable(
  'email_codes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: owner(),
    purpose: text('purpose', { enum: ['verify', 'reset'] }).notNull(),
    codeHash: text('code_hash').notNull(),
    expiresAt: time('expires_at').notNull(),
    usedAt: time('used_at'),
    attempts: integer('attempts').notNull().default(0),
  },
  (t) => [
    index('email_codes_user').on(t.userId, t.purpose),
    check('email_codes_purpose', sql`${t.purpose} in ('verify', 'reset')`),
  ],
);

/** Present on every synced table. */
const synced = () => ({
  id: uuid('id').notNull(),
  userId: owner(),
  createdAt: time('created_at').notNull(),
  /** Set by the phone; the newer write wins. */
  updatedAt: time('updated_at').notNull(),
  deletedAt: time('deleted_at'),
  /** Every server write must set this again with nextval(). */
  serverVersion: bigint('server_version', { mode: 'number' })
    .notNull()
    .default(sql`nextval('server_version')`),
});

const links = () => ({
  categoryId: uuid('category_id'),
  assetId: uuid('asset_id'),
  liabilityId: uuid('liability_id'),
});

export const categories = pgTable(
  'categories',
  {
    ...synced(),
    name: text('name').notNull(),
    kind: text('kind', { enum: ['expense', 'income'] }).notNull(),
    isEssential: boolean('is_essential').notNull(),
    monthlyBudgetPaise: money('monthly_budget_paise'),
    icon: text('icon').notNull(),
    colour: text('colour').notNull(),
    sortOrder: integer('sort_order').notNull(),
    archived: boolean('archived').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.id] }),
    index('categories_version').on(t.userId, t.serverVersion),
    check('categories_kind', sql`${t.kind} in ('expense', 'income')`),
    check('categories_budget', sql`${t.monthlyBudgetPaise} >= 0`),
    // The built-in "Asset purchases" (F19).
    check(
      'categories_asset_purchases',
      sql`${t.id} <> '00000000-0000-4000-8000-000000000013' or (not ${t.isEssential} and ${t.deletedAt} is null)`,
    ),
  ],
);

export const assets = pgTable(
  'assets',
  {
    ...synced(),
    name: text('name').notNull(),
    type: text('type', {
      enum: ['fixed_deposit', 'property', 'freelance', 'business', 'shares', 'equipment', 'other'],
    }).notNull(),
    currentValuePaise: money('current_value_paise'),
    purchaseCostPaise: money('purchase_cost_paise'),
    acquiredOn: day('acquired_on'),
    isActive: boolean('is_active').notNull(),
    note: text('note'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.id] }),
    index('assets_version').on(t.userId, t.serverVersion),
    check(
      'assets_type',
      sql`${t.type} in ('fixed_deposit', 'property', 'freelance', 'business', 'shares', 'equipment', 'other')`,
    ),
    check('assets_amounts', sql`${t.currentValuePaise} >= 0 and ${t.purchaseCostPaise} >= 0`),
  ],
);

export const liabilities = pgTable(
  'liabilities',
  {
    ...synced(),
    name: text('name').notNull(),
    monthlyPaymentPaise: money('monthly_payment_paise').notNull(),
    balancePaise: money('balance_paise').notNull(),
    balanceAsOf: day('balance_as_of').notNull(),
    endsOn: day('ends_on'),
    isActive: boolean('is_active').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.id] }),
    index('liabilities_version').on(t.userId, t.serverVersion),
    check('liabilities_amounts', sql`${t.monthlyPaymentPaise} > 0 and ${t.balancePaise} >= 0`),
  ],
);

/** Each kind points at exactly what it needs and nothing else (F35). */
const LINKS_MATCH_KIND = sql.raw(`num_nonnulls(category_id, asset_id, liability_id) = 1 and (
  (kind = 'expense' and category_id is not null) or
  (kind = 'asset_cost' and asset_id is not null) or
  (kind = 'liability_payment' and liability_id is not null) or
  (kind = 'income' and liability_id is null)
)`);

type Linked = Record<'userId' | 'categoryId' | 'assetId' | 'liabilityId', AnyPgColumn>;

const linkKeys = (table: string, t: Linked) => [
  foreignKey({
    name: `${table}_category`,
    columns: [t.userId, t.categoryId],
    foreignColumns: [categories.userId, categories.id],
  }),
  foreignKey({
    name: `${table}_asset`,
    columns: [t.userId, t.assetId],
    foreignColumns: [assets.userId, assets.id],
  }),
  foreignKey({
    name: `${table}_liability`,
    columns: [t.userId, t.liabilityId],
    foreignColumns: [liabilities.userId, liabilities.id],
  }),
];

export const recurringRules = pgTable(
  'recurring_rules',
  {
    ...synced(),
    kind: text('kind', {
      enum: ['expense', 'income', 'asset_cost', 'liability_payment'],
    }).notNull(),
    amountPaise: money('amount_paise').notNull(),
    ...links(),
    note: text('note'),
    frequency: text('frequency', { enum: ['monthly'] }).notNull(),
    /** 1 to 28, or 0 for the month's last day, as on the phone. */
    dayOfMonth: integer('day_of_month').notNull(),
    startDate: day('start_date').notNull(),
    isReliable: boolean('is_reliable').notNull(),
    isActive: boolean('is_active').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.id] }),
    index('recurring_rules_version').on(t.userId, t.serverVersion),
    ...linkKeys('recurring_rules', t),
    check('recurring_rules_amount', sql`${t.amountPaise} > 0`),
    check('recurring_rules_links', LINKS_MATCH_KIND),
    check('recurring_rules_frequency', sql`${t.frequency} = 'monthly'`),
    check('recurring_rules_day', sql`${t.dayOfMonth} between 0 and 28`),
  ],
);

export const entries = pgTable(
  'entries',
  {
    ...synced(),
    kind: text('kind', {
      enum: ['expense', 'income', 'asset_cost', 'liability_payment'],
    }).notNull(),
    amountPaise: money('amount_paise').notNull(),
    date: day('date').notNull(),
    status: text('status', { enum: ['pending', 'confirmed', 'skipped'] }).notNull(),
    ...links(),
    recurringRuleId: uuid('recurring_rule_id'),
    note: text('note'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.id] }),
    index('entries_version').on(t.userId, t.serverVersion),
    index('entries_user_date').on(t.userId, t.date),
    index('entries_user_asset_date').on(t.userId, t.assetId, t.date),
    ...linkKeys('entries', t),
    foreignKey({
      name: 'entries_recurring_rule',
      columns: [t.userId, t.recurringRuleId],
      foreignColumns: [recurringRules.userId, recurringRules.id],
    }),
    check('entries_amount', sql`${t.amountPaise} > 0`),
    check('entries_links', LINKS_MATCH_KIND),
    check('entries_status', sql`${t.status} in ('pending', 'confirmed', 'skipped')`),
  ],
);

export const cashSnapshots = pgTable(
  'cash_snapshots',
  {
    ...synced(),
    date: day('date').notNull(),
    amountPaise: money('amount_paise').notNull(),
    note: text('note'),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.id] }),
    index('cash_snapshots_version').on(t.userId, t.serverVersion),
    check('cash_snapshots_amount', sql`${t.amountPaise} >= 0`),
  ],
);
