import { categoryChanges, parseAmount } from './model';

const category = (id: string, over: object = {}) => ({
  id,
  name: id,
  kind: 'expense' as const,
  isEssential: true,
  monthlyBudgetPaise: null,
  archived: false,
  deletedAt: null,
  ...over,
});

describe('parseAmount', () => {
  it('tells nothing typed apart from nonsense', () => {
    expect(parseAmount('  ')).toBeNull();
    expect(parseAmount('12,000')).toBe(1_200_000);
    expect(parseAmount('twelve')).toBeUndefined();
    expect(parseAmount('9999999999')).toBeUndefined();
  });
});

describe('categoryChanges', () => {
  const rent = category('rent');
  const fun = category('fun', { isEssential: false });

  it('writes nothing for categories left as they were', () => {
    expect(categoryChanges([rent, fun], new Map())).toEqual([]);
    // Switched off and on again.
    expect(categoryChanges([rent], new Map([['rent', { essential: true, amount: '' }]]))).toEqual(
      [],
    );
  });

  it('records a new amount or a new answer', () => {
    const choices = new Map([
      ['rent', { essential: true, amount: '12000' }],
      ['fun', { essential: true, amount: '' }],
    ]);
    expect(categoryChanges([rent, fun], choices)).toEqual([
      { id: 'rent', changes: { isEssential: true, monthlyBudgetPaise: 1_200_000 } },
      { id: 'fun', changes: { isEssential: true, monthlyBudgetPaise: null } },
    ]);
  });

  it('keeps the old budget of a category you switch off', () => {
    const budgeted = category('rent', { monthlyBudgetPaise: 500 });
    const choices = new Map([['rent', { essential: false, amount: '99' }]]);
    expect(categoryChanges([budgeted], choices)).toEqual([
      { id: 'rent', changes: { isEssential: false, monthlyBudgetPaise: 500 } },
    ]);
  });
});
