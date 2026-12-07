/**
 * The starting categories (plan section 6). Their IDs are the same on every phone, so they
 * never duplicate after sync (F11), and their timestamps are fixed in the past, so a new
 * phone never overwrites your edits from another one (F39).
 */
import { ASSET_PURCHASES_CATEGORY_ID, type CategoryKind } from '@asset-manager/core';

import { categories } from './schema';
import type { Db } from './types';

export const SEEDED_AT = '2000-01-01T00:00:00.000Z';

const seedId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** [number, name, kind, essential, icon, colour]. Never reuse or renumber an entry. */
const SEEDS: [number, string, CategoryKind, boolean, string, string][] = [
  [1, 'Rent', 'expense', true, 'house', 'brown'],
  [2, 'Groceries', 'expense', true, 'shopping-basket', 'olive'],
  [3, 'Electricity', 'expense', true, 'zap', 'amber'],
  [4, 'Phone and internet', 'expense', true, 'wifi', 'teal'],
  [5, 'Health', 'expense', true, 'heart-pulse', 'rose'],
  [6, 'Transport', 'expense', false, 'bus', 'slate'],
  [7, 'Eating out', 'expense', false, 'utensils', 'orange'],
  [8, 'Family', 'expense', false, 'users', 'purple'],
  [9, 'Shopping', 'expense', false, 'shopping-bag', 'pink'],
  [10, 'Subscriptions', 'expense', false, 'repeat', 'indigo'],
  [11, 'Education', 'expense', false, 'graduation-cap', 'teal'],
  [12, 'Other', 'expense', false, 'circle-ellipsis', 'slate'],
  [13, 'Asset purchases', 'expense', false, 'landmark', 'slate'],
  [14, 'Salary', 'income', false, 'briefcase', 'blue'],
  [15, 'Gift', 'income', false, 'gift', 'purple'],
  [16, 'Refund', 'income', false, 'undo-2', 'olive'],
  [17, 'Other', 'income', false, 'circle-ellipsis', 'slate'],
];

export const STARTING_CATEGORIES = SEEDS.map(
  ([n, name, kind, isEssential, icon, colour], sortOrder) => ({
    id: seedId(n),
    createdAt: SEEDED_AT,
    updatedAt: SEEDED_AT,
    deletedAt: null,
    name,
    kind,
    isEssential,
    monthlyBudgetPaise: null,
    icon,
    colour,
    sortOrder,
    archived: false,
  }),
);

/** The category of last resort for an expense. */
export const OTHER_EXPENSE_CATEGORY_ID = seedId(12);

if (!STARTING_CATEGORIES.some((c) => c.id === ASSET_PURCHASES_CATEGORY_ID)) {
  throw new Error('The Asset purchases category is missing from the seed list');
}

/** Safe to run on every start: rows that already exist are left exactly as they are. */
export async function seedCategories(db: Db): Promise<void> {
  await db.insert(categories).values(STARTING_CATEGORIES).onConflictDoNothing();
}
