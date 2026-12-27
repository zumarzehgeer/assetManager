/** Recurring rules and pending entries against a stand-in database. */
import { addDays, localDate, addMonths, formatDay, lastDayOfMonth } from '@asset-manager/core';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';
import { ToastProvider } from '@/ui';

import { PendingEntries } from './PendingEntries';
import { RecurringFormScreen } from './RecurringFormScreen';
import { RecurringScreen } from './RecurringScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const mockWrites = {
  create: jest.fn(async () => 'new-id'),
  update: jest.fn(async () => {}),
  remove: jest.fn(async () => {}),
  restore: jest.fn(async () => {}),
};
const mockSetSetting = jest.fn(async () => {});
let mockPending: object[] = [];
let mockRules: object[] = [];
let mockAssets: object[] = [];
let mockLoans: object[] = [];
let mockSnapshots: object[] = [];

jest.mock('@/db', () => {
  const none: never[] = [];
  const categories = [
    { id: 'rent', name: 'Rent', kind: 'expense', icon: 'house', archived: false },
  ];
  return {
    generatedThroughKey: (id: string) => `generated_through:${id}`,
    getWrites: () => mockWrites,
    setSetting: (...args: unknown[]) => mockSetSetting(...(args as [])),
    useCategories: () => categories,
    useAssets: () => mockAssets,
    useLiabilities: () => mockLoans,
    useLiabilityPayments: () => none,
    usePendingEntries: () => mockPending,
    useCashSnapshots: () => mockSnapshots,
    useRecurringRules: () => mockRules,
  };
});

const today = localDate(new Date());
const links = { categoryId: 'rent', assetId: null, liabilityId: null };
const pending = { id: 'p1', kind: 'expense', amountPaise: 1_000_000, date: today, ...links };
const rule = (over: object = {}) => ({
  id: 'r1',
  kind: 'expense',
  amountPaise: 1_000_000,
  dayOfMonth: 5,
  startDate: '2026-01-01',
  isReliable: false,
  isActive: true,
  note: null,
  ...links,
  ...over,
});

const show = (ui: React.ReactElement) => renderWithTheme(<ToastProvider>{ui}</ToastProvider>);
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));

beforeEach(() => {
  jest.clearAllMocks();
  mockPending = [];
  mockRules = [];
  mockAssets = [];
  mockLoans = [];
  mockSnapshots = [];
});

describe('pending entries', () => {
  it('shows nothing when nothing is waiting', async () => {
    await show(<PendingEntries onOpen={jest.fn()} />);
    expect(screen.queryByText(/to confirm/)).toBeNull();
  });

  it('confirms or skips with one tap, and can undo', async () => {
    mockPending = [pending];
    await show(<PendingEntries onOpen={jest.fn()} />);
    expect(screen.getByText('1 entry to confirm')).toBeOnTheScreen();

    await press('Confirm Rent, 10000 rupees');
    expect(mockWrites.update).toHaveBeenLastCalledWith('entries', 'p1', { status: 'confirmed' });
    await press('Undo');
    expect(mockWrites.update).toHaveBeenLastCalledWith('entries', 'p1', { status: 'pending' });

    await press('Skip Rent, 10000 rupees');
    expect(mockWrites.update).toHaveBeenLastCalledWith('entries', 'p1', { status: 'skipped' });
  });
});

describe('confirming an EMI', () => {
  it('says when the balance already includes it', async () => {
    mockLoans = [
      {
        id: 'bike',
        name: 'Bike',
        isActive: true,
        balancePaise: 5_000_000,
        deletedAt: null,
        balanceAsOf: today,
        endsOn: null,
      },
    ];
    mockPending = [
      { ...pending, kind: 'liability_payment', categoryId: null, liabilityId: 'bike' },
    ];
    await show(<PendingEntries onOpen={jest.fn()} />);
    await press('Confirm Bike, 10000 rupees');
    expect(
      screen.getByText('Bike confirmed. The balance from today already includes it'),
    ).toBeOnTheScreen();
  });
});

describe('confirming something due before your balance', () => {
  it('says that cash is unchanged', async () => {
    mockPending = [{ ...pending, date: addDays(today, -4) }];
    mockSnapshots = [{ date: today }];
    await show(<PendingEntries onOpen={jest.fn()} />);
    await press('Confirm Rent, 10000 rupees');
    expect(
      screen.getByText('Rent confirmed. The balance from today already includes it'),
    ).toBeOnTheScreen();
  });
});

describe('changing a rule that has something waiting', () => {
  const waiting = { ...pending, recurringRuleId: 'r1' };

  it('corrects the waiting entry too', async () => {
    mockRules = [rule()];
    mockPending = [waiting, { ...pending, id: 'other', recurringRuleId: 'r9' }];
    await show(<RecurringFormScreen id="r1" onDone={jest.fn()} />);
    await press('Delete last digit');
    await press('5');
    await press('Save');
    expect(mockWrites.update).toHaveBeenCalledWith('entries', 'p1', {
      kind: 'expense',
      amountPaise: 1_000_500,
      note: null,
      ...links,
    });
    expect(mockWrites.update).not.toHaveBeenCalledWith('entries', 'other', expect.anything());
  });

  it('takes the waiting entry away with the rule, and Undo brings both back', async () => {
    mockRules = [rule()];
    mockPending = [waiting];
    await show(<RecurringFormScreen id="r1" onDone={jest.fn()} />);
    await press('Delete');
    expect(mockWrites.remove).toHaveBeenCalledWith('entries', 'p1');
    await press('Undo');
    expect(mockWrites.restore).toHaveBeenCalledWith('entries', 'p1');
    expect(mockWrites.restore).toHaveBeenCalledWith('recurringRules', 'r1');
  });

  it('says when Undo fails', async () => {
    mockRules = [rule()];
    mockWrites.restore.mockRejectedValueOnce(new Error('disk full'));
    await show(<RecurringFormScreen id="r1" onDone={jest.fn()} />);
    await press('Delete');
    await press('Undo');
    expect(screen.getByText("That didn't work. Try again.")).toBeOnTheScreen();
  });
});

describe('recurring', () => {
  const list = () => (
    <RecurringScreen onAdd={jest.fn()} onEdit={jest.fn()} onOpenEntry={jest.fn()} />
  );

  it('offers to add the first rule', async () => {
    await show(list());
    expect(screen.getByText('Nothing repeats yet')).toBeOnTheScreen();
  });

  it('says when each rule comes next, or that it is paused', async () => {
    mockRules = [rule(), rule({ id: 'r2', isActive: false })];
    await show(list());
    expect(screen.getByText(/Next .*, on the 5th of each month/)).toBeOnTheScreen();
    expect(screen.getByText('Paused, on the 5th of each month')).toBeOnTheScreen();
  });

  it('promises no date for an asset that is inactive or gone', async () => {
    mockAssets = [{ id: 'room', name: 'Room', isActive: false }];
    mockRules = [
      rule({ kind: 'income', categoryId: null, assetId: 'room' }),
      rule({ id: 'r2', kind: 'income', categoryId: null, assetId: 'deleted' }),
    ];
    await show(list());
    expect(screen.getAllByText('Stopped, on the 5th of each month')).toHaveLength(2);
  });

  it('asks about this month again when the day is moved earlier', async () => {
    mockRules = [rule({ dayOfMonth: 20 })];
    await show(<RecurringFormScreen id="r1" onDone={jest.fn()} />);
    await press('Repeats on the 20th of each month');
    await press('Day 5');
    await press('Save');
    expect(mockSetSetting).toHaveBeenCalledWith(
      'generated_through:r1',
      addDays(`${today.slice(0, 7)}-01`, -1),
    );
  });

  it('promises no date past the end of a loan', async () => {
    mockLoans = [
      {
        id: 'bike',
        name: 'Bike',
        isActive: true,
        balancePaise: 5_000_000,
        deletedAt: null,
        balanceAsOf: '2026-01-01',
        endsOn: today,
      },
    ];
    mockRules = [rule({ kind: 'liability_payment', categoryId: null, liabilityId: 'bike' })];
    await show(list());
    expect(screen.getByText('Stopped, on the 5th of each month')).toBeOnTheScreen();
  });

  it('says when a new rule will first ask, before you save it', async () => {
    await show(<RecurringFormScreen onDone={jest.fn()} />);
    const open = () => fireEvent.press(screen.getByRole('button', { name: /^Repeats on/ }));
    await open();
    await press('Last day');
    const end = lastDayOfMonth(today.slice(0, 7));
    expect(screen.getByText(`First one: ${formatDay(end, today)}`)).toBeOnTheScreen();
    // A day already gone by this month waits for the next one.
    if (today.slice(8) !== '01') {
      await open();
      await press('Day 1');
      const next = `${addMonths(today.slice(0, 7), 1)}-01`;
      expect(screen.getByText(`First one: ${formatDay(next, today)}`)).toBeOnTheScreen();
    }
  });

  it('adds a rule starting today', async () => {
    const onDone = jest.fn();
    await show(<RecurringFormScreen onDone={onDone} />);
    await press('5');
    await press('Rent');
    await fireEvent.press(screen.getByRole('button', { name: /^Repeats on/ }));
    await press('Last day');
    await press('Save');
    expect(mockWrites.create).toHaveBeenCalledWith('recurringRules', {
      kind: 'expense',
      amountPaise: 500,
      categoryId: 'rent',
      assetId: null,
      liabilityId: null,
      dayOfMonth: 'last',
      frequency: 'monthly',
      startDate: today,
      isReliable: false,
      isActive: true,
      note: null,
    });
    expect(onDone).toHaveBeenCalled();
  });

  it('resumes without asking about the paused months', async () => {
    mockRules = [rule({ isActive: false })];
    await show(<RecurringFormScreen id="r1" onDone={jest.fn()} />);
    await press('Resume');
    expect(mockSetSetting).toHaveBeenCalledWith('generated_through:r1', addDays(today, -1));
    expect(mockWrites.update).toHaveBeenCalledWith('recurringRules', 'r1', {
      isActive: true,
      startDate: today,
    });
  });

  it('deletes a rule, with Undo', async () => {
    mockRules = [rule()];
    await show(<RecurringFormScreen id="r1" onDone={jest.fn()} />);
    await press('Delete');
    expect(mockWrites.remove).toHaveBeenCalledWith('recurringRules', 'r1');
    await press('Undo');
    expect(mockWrites.restore).toHaveBeenCalledWith('recurringRules', 'r1');
  });
});

it('says so when what you were changing has gone', async () => {
  const onDone = jest.fn();
  await show(<RecurringFormScreen id="gone" onDone={onDone} />);
  expect(screen.getByText('This repeating entry was deleted')).toBeOnTheScreen();
  await press('Go back');
  expect(onDone).toHaveBeenCalled();
});
