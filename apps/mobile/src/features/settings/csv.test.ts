import type { ExportRows } from '@/db';

import { exportFiles } from './csv';

const data = {
  categories: [
    {
      id: 'c1',
      name: 'Food, drink',
      kind: 'expense',
      isEssential: true,
      monthlyBudgetPaise: null,
      archived: false,
    },
  ],
  assets: [],
  liabilities: [],
  cashSnapshots: [{ date: '2026-12-01', amountPaise: 5, note: null }],
  entries: [
    {
      date: '2026-12-05',
      kind: 'expense',
      amountPaise: 45_050,
      status: 'confirmed',
      categoryId: 'c1',
      assetId: null,
      liabilityId: null,
      note: '=HYPERLINK("x")\nدودھ',
    },
    {
      date: '2026-12-06',
      kind: 'income',
      amountPaise: 100,
      status: 'pending',
      categoryId: null,
      assetId: 'gone',
      liabilityId: null,
      note: null,
    },
  ],
} as unknown as ExportRows;

const files = exportFiles(data);

it('makes the five files, each with a byte-order mark', () => {
  expect(Object.keys(files)).toEqual([
    'entries.csv',
    'assets.csv',
    'liabilities.csv',
    'categories.csv',
    'cash_snapshots.csv',
  ]);
  for (const text of Object.values(files)) expect(text.startsWith('﻿')).toBe(true);
});

it('writes rupees with two decimals, joins names and escapes text', () => {
  const [, first, second] = String(files['entries.csv']).split('\r\n');
  expect(first).toBe(
    '2026-12-05,expense,450.50,confirmed,"Food, drink",,,"\'=HYPERLINK(""x"")\nدودھ"',
  );
  expect(second).toBe('2026-12-06,income,1.00,pending,,Unknown,,');
  expect(files['cash_snapshots.csv']).toContain('2026-12-01,0.05,');
});
