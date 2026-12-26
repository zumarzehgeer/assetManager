/**
 * Plan Phase 9: with 5,000+ entries the screens must stay quick. This runs the reads and sums
 * Home, Entries and Assets do against a real SQLite database holding six thousand entries.
 *
 * It catches a slow query or a quadratic loop. It does NOT time a phone: a mid-range phone is
 * several times slower than the machine running this, so the budgets leave room for that.
 * Cold start and real screen drawing are measured by hand (docs/RELEASE_CHECKS.md).
 */
import {
  addMonths,
  allocateCoverage,
  assetNetIncome,
  essentialCost,
  historyStartMonth,
  localDate,
  monthOf,
  monthTotals,
  rankAssets,
  rankingStart,
  type Asset,
  type Category,
  type Entry,
} from '@asset-manager/core';

import {
  assetMonthTotalsQuery,
  entriesInMonthQuery,
  entriesSinceQuery,
  firstHistoryDateQuery,
  toMonthlyNets,
} from './queries';
import { entries } from './schema';
import { openTestDb } from './testing/testDb';

const COUNT = 6_000;
const ASSETS = 12;
const today = localDate(new Date());
const month = monthOf(today);

/** Five years of entries ending today: most are spending, a third belong to an asset. */
function sampleEntries(): Entry[] {
  const out: Entry[] = [];
  for (let i = 0; i < COUNT; i++) {
    const monthsBack = Math.floor((i / COUNT) * 60);
    const date = `${addMonths(month, -monthsBack)}-${String((i % 28) + 1).padStart(2, '0')}`;
    const asset = i % 3 === 0 ? `asset${i % ASSETS}` : null;
    out.push({
      id: `entry${i}`,
      kind: asset ? (i % 2 === 0 ? 'income' : 'asset_cost') : 'expense',
      amountPaise: 10_000 + (i % 97) * 100,
      date,
      status: 'confirmed',
      categoryId: asset ? null : `category${i % 8}`,
      assetId: asset,
      liabilityId: null,
      createdAt: `${date}T10:00:00.000Z`,
      deletedAt: null,
    });
  }
  return out;
}

async function seeded() {
  const { db } = await openTestDb();
  const rows = sampleEntries();
  for (let at = 0; at < rows.length; at += 500) {
    await db
      .insert(entries)
      .values(
        rows.slice(at, at + 500).map((r) => ({ ...r, updatedAt: r.createdAt, note: 'note' })),
      );
  }
  return db;
}

/** The slowest of a few runs, so one slow start doesn't hide a slow query. */
async function slowest(work: () => unknown | Promise<unknown>, runs = 5): Promise<number> {
  let worst = 0;
  for (let i = 0; i < runs; i++) {
    const started = Date.now();
    await work();
    worst = Math.max(worst, Date.now() - started);
  }
  return worst;
}

const categories: Category[] = Array.from({ length: 8 }, (_, i) => ({
  id: `category${i}`,
  name: `Category ${i}`,
  kind: 'expense',
  isEssential: i < 4,
  monthlyBudgetPaise: i < 2 ? 500_000 : null,
  icon: 'house',
  colour: 'blue',
  sortOrder: i,
  archived: false,
  deletedAt: null,
}));

const assets: Asset[] = Array.from({ length: ASSETS }, (_, i) => ({
  id: `asset${i}`,
  name: `Asset ${i}`,
  type: 'property',
  currentValuePaise: 5_000_000,
  purchaseCostPaise: 4_000_000,
  acquiredOn: '2021-01-01',
  isActive: true,
  deletedAt: null,
}));

describe(`with ${COUNT} entries`, () => {
  let db: Awaited<ReturnType<typeof seeded>>;
  beforeAll(async () => {
    db = await seeded();
  });

  it('draws Home’s numbers well inside 250 ms', async () => {
    const ms = await slowest(async () => {
      // What Home's numbers are made of (features/home/model.ts), without the screen.
      const since = await entriesSinceQuery(db, `${addMonths(month, -4)}-01`);
      const [first] = await firstHistoryDateQuery(db);
      const historyStart = historyStartMonth(first?.date ?? null);
      const input = { categories, entries: since, month, historyStart };
      monthTotals(since, month);
      essentialCost(input);
      assetNetIncome(since, month);
      const previous = addMonths(month, -1);
      allocateCoverage(
        essentialCost({ ...input, month: previous }).items,
        assetNetIncome(since, previous),
      );
    });
    expect(ms).toBeLessThan(250);
  });

  it('loads a month of Entries quickly', async () => {
    expect(await slowest(() => entriesInMonthQuery(db, addMonths(month, -3)))).toBeLessThan(250);
  });

  it('searches every entry without stalling', async () => {
    let found = 0;
    const ms = await slowest(async () => {
      const all = await entriesSinceQuery(db, '0000-01-01');
      found = all.length;
      return all.filter((e) => e.id.includes('99'));
    });
    expect(found).toBe(COUNT);
    expect(ms).toBeLessThan(600);
  });

  it('ranks the assets from a year of entries, and sums each month of their history', async () => {
    const ms = await slowest(async () => {
      const year = await entriesSinceQuery(db, rankingStart(today));
      rankAssets(assets, year, today);
      toMonthlyNets(await assetMonthTotalsQuery(db));
    });
    expect(ms).toBeLessThan(250);
  });
});
