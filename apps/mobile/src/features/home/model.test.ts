import { homeEntriesFrom, homeNumbers } from './model';

const rent = {
  id: 'rent',
  name: 'Rent',
  kind: 'expense' as const,
  isEssential: true,
  monthlyBudgetPaise: 1_000_000,
  archived: false,
  deletedAt: null,
};
const entry = (date: string, amountPaise: number, over: object = {}) => ({
  id: `${date}-${amountPaise}`,
  kind: 'income' as const,
  amountPaise,
  date,
  status: 'confirmed' as const,
  categoryId: null,
  assetId: 'flat',
  liabilityId: null,
  createdAt: `${date}T10:00:00.000Z`,
  deletedAt: null,
  ...over,
});
const spend = (date: string, amountPaise: number) =>
  entry(date, amountPaise, { kind: 'expense', categoryId: 'rent', assetId: null });

const input = {
  categories: [rent],
  entries: [
    entry('2026-11-03', 400_000),
    entry('2026-12-02', 250_000),
    spend('2026-12-01', 90_000),
  ],
  month: '2026-12',
  today: '2026-12-10',
  firstHistoryDate: '2026-11-03',
};

describe('homeNumbers', () => {
  it('totals the month and measures asset income against essentials', () => {
    const numbers = homeNumbers(input);
    expect(numbers.totals).toEqual({
      incomePaise: 250_000,
      outgoPaise: 90_000,
      netPaise: 160_000,
    });
    expect(numbers.assetNetPaise).toBe(250_000);
    expect(numbers.essentials).toMatchObject([{ id: 'rent', paise: 1_000_000 }]);
  });

  it("shows last month's figure beside the current one", () => {
    expect(homeNumbers(input).lastMonthPercent).toBe(40);
  });

  it('caps it at 100, like the figure above it', () => {
    const entries = [entry('2026-11-03', 1_500_000)];
    expect(homeNumbers({ ...input, entries }).lastMonthPercent).toBe(100);
  });

  it('has no comparison on a past month', () => {
    expect(homeNumbers({ ...input, month: '2026-11' }).lastMonthPercent).toBeNull();
  });

  it('has no comparison with a month you only started logging near the end of', () => {
    expect(homeNumbers({ ...input, firstHistoryDate: '2026-11-28' }).lastMonthPercent).toBeNull();
  });

  it('has no comparison before you started logging', () => {
    expect(homeNumbers({ ...input, firstHistoryDate: '2026-12-01' }).lastMonthPercent).toBeNull();
    expect(homeNumbers({ ...input, firstHistoryDate: null }).lastMonthPercent).toBeNull();
  });
});

describe('homeEntriesFrom', () => {
  it("reaches back far enough to average for last month's figure", () => {
    expect(homeEntriesFrom('2026-12')).toBe('2026-08-01');
    expect(homeEntriesFrom('2027-02')).toBe('2026-10-01');
  });
});
