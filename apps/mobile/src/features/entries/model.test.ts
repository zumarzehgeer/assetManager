import {
  describeEntry,
  filterEntries,
  groupByDay,
  linksFor,
  NO_FILTER,
  recentFirst,
  targetsFor,
  type ListedEntry,
  type Target,
  type Lookup,
  spendingByCategory,
  dayText,
} from './model';

const category = (id: string, over: Partial<Lookup['categories'][number]> = {}) => ({
  id,
  name: id,
  kind: 'expense' as const,
  icon: 'house',
  archived: false,
  ...over,
});

const lookup: Lookup = {
  categories: [
    category('rent'),
    category('food'),
    category('old', { archived: true }),
    category('salary', { kind: 'income' }),
  ],
  assets: [
    { id: 'flat', name: 'Flat', isActive: true },
    { id: 'sold', name: 'Sold car', isActive: false },
  ],
  liabilities: [{ id: 'loan', name: 'Car loan', isActive: true }],
};

let next = 0;
const entry = (over: Partial<ListedEntry> = {}): ListedEntry => ({
  id: `e${++next}`,
  kind: 'expense',
  amountPaise: 100,
  date: '2026-12-10',
  status: 'confirmed',
  categoryId: 'food',
  assetId: null,
  liabilityId: null,
  createdAt: '2026-12-10T10:00:00.000Z',
  deletedAt: null,
  note: null,
  ...over,
});

const ids = (kind: Parameters<typeof targetsFor>[0], keep?: string) =>
  targetsFor(kind, lookup, keep).map((t) => t.id);

describe('targetsFor', () => {
  it('offers only what each kind of entry can point at', () => {
    expect(ids('expense')).toEqual(['rent', 'food']);
    expect(ids('income')).toEqual(['flat', 'salary']);
    expect(ids('asset_cost')).toEqual(['flat']);
    expect(ids('liability_payment')).toEqual(['loan']);
  });

  it('keeps an archived category on the entry that already uses it', () => {
    expect(ids('expense', 'old')).toEqual(['rent', 'food', 'old']);
    expect(ids('asset_cost', 'sold')).toEqual(['flat', 'sold']);
  });

  it('links an entry to exactly one thing', () => {
    const flat = { id: 'flat', label: 'Flat', icon: () => null, link: 'assetId' as const };
    expect(linksFor(flat as unknown as Target)).toEqual({
      categoryId: null,
      assetId: 'flat',
      liabilityId: null,
    });
  });
});

describe('recentFirst', () => {
  it('puts what you used last at the front', () => {
    const recent = [entry({ categoryId: 'food' }), entry({ categoryId: 'rent' })];
    expect(recentFirst(targetsFor('expense', lookup), recent).map((t) => t.id)).toEqual([
      'food',
      'rent',
    ]);
    expect(recentFirst(targetsFor('expense', lookup), []).map((t) => t.id)).toEqual([
      'rent',
      'food',
    ]);
  });
});

describe('describeEntry', () => {
  it('names the category, asset or loan', () => {
    expect(describeEntry(entry({ categoryId: 'rent' }), lookup).title).toBe('rent');
    expect(describeEntry(entry({ categoryId: null, assetId: 'flat' }), lookup).title).toBe('Flat');
    expect(describeEntry(entry({ categoryId: null, liabilityId: 'loan' }), lookup).title).toBe(
      'Car loan',
    );
  });

  it('says so when the parent is missing (F41)', () => {
    expect(describeEntry(entry({ categoryId: 'gone' }), lookup).title).toBe('Unknown category');
    expect(describeEntry(entry({ categoryId: null, assetId: 'gone' }), lookup).title).toBe(
      'Unknown asset',
    );
  });
});

describe('filterEntries', () => {
  const rows = [
    entry({ note: 'Milk and bread' }),
    entry({ categoryId: 'rent' }),
    entry({ kind: 'income', categoryId: 'salary' }),
  ];

  it('filters by kind, category and note together', () => {
    expect(filterEntries(rows, NO_FILTER)).toHaveLength(3);
    expect(filterEntries(rows, { ...NO_FILTER, kind: 'income' })).toEqual([rows[2]]);
    expect(filterEntries(rows, { ...NO_FILTER, categoryId: 'rent' })).toEqual([rows[1]]);
    expect(filterEntries(rows, { ...NO_FILTER, search: ' MILK ' })).toEqual([rows[0]]);
    expect(filterEntries(rows, { kind: 'income', categoryId: null, search: 'milk' })).toEqual([]);
  });
});

describe('groupByDay', () => {
  it('totals each day, counting only confirmed entries', () => {
    const days = groupByDay([
      entry({ date: '2026-12-10', amountPaise: 500 }),
      entry({ date: '2026-12-10', kind: 'income', amountPaise: 2_000 }),
      entry({ date: '2026-12-10', amountPaise: 900, status: 'pending' }),
      entry({ date: '2026-12-09', amountPaise: 300 }),
    ]);
    expect(days.map((d) => [d.date, d.netPaise, d.data.length])).toEqual([
      ['2026-12-10', 1_500, 3],
      ['2026-12-09', -300, 1],
    ]);
  });
});

describe('spendingByCategory', () => {
  it('puts the two months side by side, the biggest of this one first', () => {
    const spend = (categoryId: string, amountPaise: number, over: object = {}) => ({
      id: categoryId + amountPaise,
      kind: 'expense' as const,
      amountPaise,
      date: '2026-12-01',
      status: 'confirmed' as const,
      categoryId,
      assetId: null,
      liabilityId: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      deletedAt: null,
      ...over,
    });
    const lookup = {
      categories: [
        { id: 'food', name: 'Groceries', kind: 'expense' as const, icon: 'house', archived: false },
      ],
      assets: [],
      liabilities: [],
    };
    expect(
      spendingByCategory(
        [spend('food', 100), spend('food', 50), spend('gone', 500)],
        [spend('food', 70), spend('food', 30, { status: 'skipped' })],
        lookup,
      ),
    ).toEqual([
      { key: 'gone', label: 'Unknown category', values: [500, 0] },
      { key: 'food', label: 'Groceries', values: [150, 70] },
    ]);
  });
});

describe('dayText', () => {
  it('writes the day as you would say it', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map((d) => dayText(d).split(' ')[2])).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
    ]);
    expect(dayText('last')).toBe('on the last day of each month');
  });
});
