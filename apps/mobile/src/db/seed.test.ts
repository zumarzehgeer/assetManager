import { categorySchema } from '@asset-manager/contracts';

import { categoriesQuery } from './queries';
import { categories } from './schema';
import { OTHER_EXPENSE_CATEGORY_ID, SEEDED_AT, STARTING_CATEGORIES, seedCategories } from './seed';
import { openTestDb } from './testing/testDb';
import { createWrites } from './writes';

async function seeded() {
  const { db } = await openTestDb();
  await seedCategories(db);
  return db;
}

describe('starting categories', () => {
  it('are all valid records with distinct IDs', () => {
    STARTING_CATEGORIES.forEach((c) => expect(categorySchema.parse(c)).toEqual(c));
    expect(new Set(STARTING_CATEGORIES.map((c) => c.id)).size).toBe(STARTING_CATEGORIES.length);
  });

  it('mark the five essentials from the plan', () => {
    expect(STARTING_CATEGORIES.filter((c) => c.isEssential).map((c) => c.name)).toEqual([
      'Rent',
      'Groceries',
      'Electricity',
      'Phone and internet',
      'Health',
    ]);
  });

  // docs/DESIGN.md: blue pen means money in, red pen means money out.
  it('never use a pen colour as decoration', () => {
    const misused = STARTING_CATEGORIES.filter(
      (c) => c.colour === 'red' || (c.colour === 'blue' && c.kind !== 'income'),
    );
    expect(misused.map((c) => c.name)).toEqual([]);
  });
});

describe('seeding', () => {
  it('adds the starting categories once, dated far in the past', async () => {
    const db = await seeded();
    await seedCategories(db);
    const rows = await db.select().from(categories);
    expect(rows).toHaveLength(17);
    expect(rows.every((r) => r.updatedAt === SEEDED_AT && r.dirty)).toBe(true);
  });

  it('never overwrites a category you have changed', async () => {
    const db = await seeded();
    const writes = createWrites(db, { now: () => new Date(), newId: () => 'unused' });
    await writes.update('categories', OTHER_EXPENSE_CATEGORY_ID, { name: 'Misc' });
    await seedCategories(db);
    expect((await categoriesQuery(db)).map((c) => c.name)).toContain('Misc');
  });
});
