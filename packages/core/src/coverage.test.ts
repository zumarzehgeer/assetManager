import { describe, expect, it } from 'vitest';

import { allocateCoverage, type Essential } from './coverage';

const ESSENTIALS: Essential[] = [
  { id: 'phone', label: 'Phone', paise: 60_000 },
  { id: 'rent', label: 'Rent', paise: 1_200_000 },
  { id: 'groceries', label: 'Groceries', paise: 700_000 },
  { id: 'power', label: 'Electricity', paise: 150_000 },
];

describe('allocateCoverage', () => {
  it('fills the largest bill first', () => {
    const { rows } = allocateCoverage(ESSENTIALS, 1_500_000);
    expect(rows.map((r) => [r.id, r.coveredPaise])).toEqual([
      ['rent', 1_200_000],
      ['groceries', 300_000],
      ['power', 0],
      ['phone', 0],
    ]);
  });

  it('orders equal bills by name, so the order never jumps around', () => {
    const equal = [
      { id: 'b', label: 'Water', paise: 100 },
      { id: 'a', label: 'Gas', paise: 100 },
    ];
    expect(allocateCoverage(equal, 100).rows.map((r) => r.label)).toEqual(['Gas', 'Water']);
  });

  it.each([29, 57, 58])('shows exactly %i percent covered', (percent) => {
    const bill = [{ id: 'rent', label: 'Rent', paise: 10_000 }];
    expect(allocateCoverage(bill, percent * 100).percent).toBe(percent);
  });

  it('reports the share of each bill covered', () => {
    const { rows } = allocateCoverage(ESSENTIALS, 1_500_000);
    expect(rows[0]?.share).toBe(1);
    expect(rows[1]?.share).toBeCloseTo(3 / 7);
  });

  it('rounds the overall percent down', () => {
    // 2,109,999 of 2,110,000 covered is 99.99%: must not read as 100%.
    expect(allocateCoverage(ESSENTIALS, 2_109_999).percent).toBe(99);
  });

  it('keeps income beyond the essentials as spare', () => {
    const coverage = allocateCoverage(ESSENTIALS, 2_500_000);
    expect(coverage.percent).toBe(100);
    expect(coverage.sparePaise).toBe(390_000);
  });

  it('treats no income or negative income as nothing covered', () => {
    expect(allocateCoverage(ESSENTIALS, 0).percent).toBe(0);
    expect(allocateCoverage(ESSENTIALS, -5_000).rows.every((r) => r.coveredPaise === 0)).toBe(true);
  });

  it('ignores zero-cost essentials and handles an empty list', () => {
    expect(allocateCoverage([{ id: 'x', label: 'X', paise: 0 }], 100).rows).toEqual([]);
    expect(allocateCoverage([], 100)).toEqual({
      rows: [],
      totalPaise: 0,
      sparePaise: 100,
      percent: 0,
    });
  });
});

describe('allocateCoverage with assets that lost money', () => {
  it('gives a negative percent and fills nothing', () => {
    const coverage = allocateCoverage([{ id: 'rent', label: 'Rent', paise: 1_000_000 }], -100_000);
    expect(coverage.percent).toBe(-10);
    expect(coverage.rows[0]?.coveredPaise).toBe(0);
  });
});
