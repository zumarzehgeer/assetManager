import { summarise, termsText } from './model';

const loan = (over: object = {}) => ({
  id: 'car',
  monthlyPaymentPaise: 1_200_000,
  balancePaise: 5_000_000,
  balanceAsOf: '2026-12-01',
  endsOn: null,
  isActive: true,
  deletedAt: null,
  ...over,
});

const payment = (date: string, amountPaise: number) => ({
  id: date,
  kind: 'liability_payment' as const,
  amountPaise,
  date,
  status: 'confirmed' as const,
  categoryId: null,
  assetId: null,
  liabilityId: 'car',
  createdAt: `${date}T10:00:00.000Z`,
  deletedAt: null,
});

describe('summarise', () => {
  const only = (over: object, entries = [payment('2026-12-05', 1_200_000)]) =>
    summarise([loan(over)], entries, '2026-12-10')[0];

  it('takes payments off the balance you typed', () => {
    expect(only({})).toMatchObject({ balancePaise: 3_800_000, finished: null });
  });

  it('says why a loan no longer counts', () => {
    expect(only({ balancePaise: 0 })?.finished).toBe('Paid off');
    expect(only({ endsOn: '2026-11-30' })?.finished).toBe('Ended');
    expect(only({ isActive: false })?.finished).toBe('Marked finished');
  });
});

it('asks about a loan whose payments add up to its balance, and still counts it', () => {
  const [car] = summarise(
    [loan({ balancePaise: 1_000_000 })],
    [payment('2026-12-05', 1_200_000)],
    '2026-12-10',
  );
  expect(car).toMatchObject({ balancePaise: 0, mayBePaidOff: true, finished: null });
});

describe('termsText', () => {
  it('names the last month when there is one', () => {
    expect(termsText(loan())).toBe('₹12,000 a month');
    expect(termsText(loan({ endsOn: '2030-03-31' }))).toBe('₹12,000 a month until March 2030');
  });
});
