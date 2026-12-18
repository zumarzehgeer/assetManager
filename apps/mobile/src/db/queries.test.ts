import {
  ASSET_PURCHASES_CATEGORY_ID,
  assetMonthlyNets,
  firstHistoryDate,
  type Entry,
} from '@asset-manager/core';

import {
  assetEntriesQuery,
  assetMonthTotalsQuery,
  entriesInMonthQuery,
  entriesSinceQuery,
  firstHistoryDateQuery,
  toMonthlyNets,
} from './queries';
import { entries } from './schema';
import { openTestDb } from './testing/testDb';

let next = 0;
function row(over: Partial<Entry>): Entry {
  return {
    id: `e${++next}`,
    kind: 'expense',
    amountPaise: 100,
    date: '2026-11-10',
    status: 'confirmed',
    categoryId: 'food',
    assetId: null,
    liabilityId: null,
    createdAt: '2026-11-10T10:00:00.000Z',
    deletedAt: null,
    ...over,
  };
}

const flat = { assetId: 'flat', categoryId: null };
const ROWS = [
  row({ date: '2019-03-01', categoryId: ASSET_PURCHASES_CATEGORY_ID }),
  row({ date: '2026-01-02', status: 'pending' }),
  row({ date: '2026-02-02', deletedAt: '2026-02-03T00:00:00.000Z' }),
  row({ date: '2026-10-31', ...flat, kind: 'income', amountPaise: 9_000 }),
  row({ date: '2026-11-01', ...flat, kind: 'income', amountPaise: 8_000 }),
  row({ date: '2026-11-30', ...flat, kind: 'asset_cost', amountPaise: 1_500 }),
  row({ date: '2026-11-15', ...flat, kind: 'income', status: 'skipped' }),
  row({ date: '2026-12-01' }),
];

async function seeded() {
  const { db } = await openTestDb();
  await db.insert(entries).values(ROWS.map((r) => ({ ...r, updatedAt: r.createdAt, note: null })));
  return db;
}

describe('queries', () => {
  it('loads one month, newest first, without deleted rows', async () => {
    const dates = (await entriesInMonthQuery(await seeded(), '2026-11')).map((e) => e.date);
    expect(dates).toEqual(['2026-11-30', '2026-11-15', '2026-11-01']);
  });

  it('loads everything since a date', async () => {
    const found = await entriesSinceQuery(await seeded(), '2026-11-30');
    expect(found.map((e) => e.date)).toEqual(['2026-12-01', '2026-11-30']);
  });

  it('loads one asset’s entries, newest first, without deleted rows', async () => {
    const found = await assetEntriesQuery(await seeded(), 'flat');
    expect(found.map((e) => e.date)).toEqual([
      '2026-11-30',
      '2026-11-15',
      '2026-11-01',
      '2026-10-31',
    ]);
  });

  it('finds the same history start as core does', async () => {
    const [found] = await firstHistoryDateQuery(await seeded());
    expect(found?.date).toBe('2026-11-30');
    expect(found?.date).toBe(firstHistoryDate(ROWS));
  });

  it('does not start your history at backdated income', async () => {
    const { db } = await openTestDb();
    const rows = [
      row({ kind: 'income', date: '2026-09-01', categoryId: null, assetId: 'fd' }),
      row({ date: '2026-12-18' }),
    ];
    await db.insert(entries).values(
      rows.map((r) => ({
        ...r,
        updatedAt: r.createdAt,
        recurringRuleId: null,
        note: null,
      })),
    );
    const [found] = await firstHistoryDateQuery(db);
    expect(found?.date).toBe('2026-12-18');
    expect(firstHistoryDate(rows)).toBe('2026-12-18');
  });

  it('has no history start with no entries', async () => {
    const [found] = await firstHistoryDateQuery((await openTestDb()).db);
    expect(found?.date).toBeNull();
  });

  it('totals each asset by month exactly as core does', async () => {
    const nets = toMonthlyNets(await assetMonthTotalsQuery(await seeded()));
    expect([...nets.keys()]).toEqual(['flat']);
    expect(nets.get('flat')).toEqual(assetMonthlyNets(ROWS, 'flat'));
    expect(nets.get('flat')?.get('2026-11')).toBe(6_500);
  });
});
