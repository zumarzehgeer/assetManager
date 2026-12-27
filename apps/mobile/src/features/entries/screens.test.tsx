import { addDays, localDate } from '@asset-manager/core';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { renderWithTheme } from '@/test/render';
import { ThemeProvider } from '@/theme';
import { ToastProvider } from '@/ui';

import { EntriesScreen } from './EntriesScreen';
import { EntryEditScreen } from './EntryEditScreen';
import { QuickAddForm } from './QuickAddSheet';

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
let mockEntries: object[] = [];
let mockLoans: object[] = [];
let mockSnapshots: object[] = [];

jest.mock('@/db', () => {
  const category = (id: string, name: string) => ({
    id,
    name,
    kind: 'expense',
    icon: 'house',
    archived: false,
    sortOrder: 0,
  });
  const categories = [category('rent', 'Rent'), category('food', 'Groceries')];
  const none: never[] = [];
  return {
    getWrites: () => mockWrites,
    useCategories: () => categories,
    useAssets: () => none,
    useRecurringRules: () => none,
    useCashSnapshots: () => mockSnapshots,
    useLiabilities: () => mockLoans,
    useLiabilityPayments: () =>
      mockEntries.filter((e) => (e as { liabilityId: string }).liabilityId),
    useEntries: (month: string) =>
      mockEntries.filter((e) => (e as { date: string }).date.startsWith(month)),
    useEntriesSince: (from: string) =>
      mockEntries.filter((e) => (e as { date: string }).date >= from),
    useEntry: (id: string) => mockEntries.find((e) => (e as { id: string }).id === id) ?? null,
  };
});

const today = localDate(new Date());
const entry = (over: object = {}) => ({
  id: 'e1',
  kind: 'expense',
  amountPaise: 45_050,
  date: today,
  status: 'confirmed',
  categoryId: 'food',
  assetId: null,
  liabilityId: null,
  note: 'Milk',
  createdAt: `${today}T10:00:00.000Z`,
  deletedAt: null,
  ...over,
});

const show = (ui: React.ReactElement) => renderWithTheme(<ToastProvider>{ui}</ToastProvider>);
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
async function type(keys: string[]) {
  for (const key of keys) await press(key);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockEntries = [];
  mockLoans = [];
});

const never = () => new Promise<never>(() => {});
const fail = () => Promise.reject(new Error('disk full'));

describe('Quick add', () => {
  it('saves once, however fast you tap', async () => {
    mockWrites.create.mockImplementationOnce(never);
    await show(<QuickAddForm onSaved={jest.fn()} />);
    await type(['5']);
    await press('Rent');
    await press('Rent');
    expect(mockWrites.create).toHaveBeenCalledTimes(1);
  });

  it('says when saving fails, and lets you try again', async () => {
    mockWrites.create.mockImplementationOnce(fail);
    await show(<QuickAddForm onSaved={jest.fn()} />);
    await type(['5']);
    await press('Rent');
    expect(screen.getByText("That didn't save. Try again.")).toBeOnTheScreen();
    await press('Rent');
    expect(mockWrites.create).toHaveBeenCalledTimes(2);
  });

  it('saves an expense with an amount and one tap, then offers Undo', async () => {
    const onSaved = jest.fn();
    await show(<QuickAddForm onSaved={onSaved} />);

    await type(['4', '5', '0']);
    await press('Groceries');

    expect(mockWrites.create).toHaveBeenCalledWith('entries', {
      kind: 'expense',
      amountPaise: 45_000,
      date: today,
      status: 'confirmed',
      categoryId: 'food',
      assetId: null,
      liabilityId: null,
      recurringRuleId: null,
      note: null,
    });
    expect(onSaved).toHaveBeenCalled();
    expect(screen.getByText('Expense saved')).toBeOnTheScreen();
    await press('Undo');
    expect(mockWrites.remove).toHaveBeenCalledWith('entries', 'new-id');
  });

  it('asks for an amount instead of saving nothing', async () => {
    await show(<QuickAddForm onSaved={jest.fn()} />);
    await press('Rent');
    expect(screen.getByText('Type an amount first.')).toBeOnTheScreen();
    expect(mockWrites.create).not.toHaveBeenCalled();
  });

  it('saves the note and an earlier date', async () => {
    await show(<QuickAddForm onSaved={jest.fn()} />);
    await type(['9']);
    await fireEvent.press(screen.getByText('Today, add note'));
    await fireEvent.changeText(screen.getByLabelText('Note (optional)'), '  Tea  ');
    await press('Yesterday');
    await press('Rent');
    expect(mockWrites.create).toHaveBeenCalledWith(
      'entries',
      expect.objectContaining({ note: 'Tea', date: addDays(today, -1), categoryId: 'rent' }),
    );
  });

  it('fills the form from one of your last entries, ready to save with one tap', async () => {
    mockEntries = [entry({ date: addDays(today, -3) })];
    await show(<QuickAddForm onSaved={jest.fn()} />);
    await press('Income');
    await fireEvent.press(screen.getByRole('button', { name: /^Use again: Groceries/ }));
    expect(screen.getByText('Tap Groceries to save it.')).toBeOnTheScreen();
    expect(mockWrites.create).not.toHaveBeenCalled();
    await press('Groceries');
    expect(mockWrites.create).toHaveBeenCalledWith(
      'entries',
      expect.objectContaining({
        kind: 'expense',
        amountPaise: 45_050,
        note: 'Milk',
        categoryId: 'food',
        date: today,
      }),
    );
  });

  it('takes you to where an empty list can be filled', async () => {
    const onSetUp = jest.fn();
    await show(<QuickAddForm onSaved={jest.fn()} onSetUp={onSetUp} />);
    await press('Cost');
    await press('Add asset');
    expect(onSetUp).toHaveBeenCalledWith('asset_cost');
    await press('EMI');
    await press('Open Liabilities');
    expect(onSetUp).toHaveBeenCalledWith('liability_payment');
  });

  it('explains why a cost cannot be added without an asset', async () => {
    await show(<QuickAddForm onSaved={jest.fn()} />);
    await press('Cost');
    expect(screen.getByText(/A cost belongs to an asset/)).toBeOnTheScreen();
  });
});

describe('Entries', () => {
  it('groups by day and opens an entry', async () => {
    mockEntries = [entry()];
    const onOpen = jest.fn();
    await show(<EntriesScreen onOpen={onOpen} />);
    expect(screen.getAllByText('Today').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByText('Milk'));
    expect(onOpen).toHaveBeenCalledWith('e1');
  });

  it('deletes with the screen reader action, and can undo', async () => {
    mockEntries = [entry()];
    await show(<EntriesScreen onOpen={jest.fn()} />);
    await act(async () => {
      await fireEvent(screen.getByRole('button', { name: /Milk/ }), 'accessibilityAction', {
        nativeEvent: { actionName: 'delete' },
      });
    });
    expect(mockWrites.remove).toHaveBeenCalledWith('entries', 'e1');
    await press('Undo');
    expect(mockWrites.restore).toHaveBeenCalledWith('entries', 'e1');
  });

  it('keeps the chip of the category you filtered by, even with no entries left', async () => {
    mockEntries = [entry(), entry({ id: 'e2', categoryId: 'rent', note: 'May' })];
    const view = await show(<EntriesScreen onOpen={jest.fn()} />);
    await press('Search and filter');
    await press('Groceries');
    expect(screen.queryByText('May')).toBeNull();

    mockEntries = [entry({ id: 'e2', categoryId: 'rent', note: 'May' })];
    await view.rerender(
      <ThemeProvider initialPreference="light">
        <ToastProvider>
          <EntriesScreen onOpen={jest.fn()} />
        </ToastProvider>
      </ThemeProvider>,
    );
    await press('Groceries'); // still there, so it can be turned off
    expect(screen.getByText('May')).toBeOnTheScreen();
  });

  it('undoes only once, and says if a delete fails', async () => {
    mockEntries = [entry()];
    await show(<EntriesScreen onOpen={jest.fn()} />);
    const swipeAway = () =>
      fireEvent(screen.getByRole('button', { name: /Milk/ }), 'accessibilityAction', {
        nativeEvent: { actionName: 'delete' },
      });
    await act(async () => {
      await swipeAway();
    });
    const undo = screen.getByLabelText('Undo');
    await fireEvent.press(undo);
    await fireEvent.press(undo);
    expect(mockWrites.restore).toHaveBeenCalledTimes(1);

    mockWrites.remove.mockImplementationOnce(fail);
    await act(async () => {
      await swipeAway();
    });
    expect(screen.getByText("That didn't work. Try again.")).toBeOnTheScreen();
  });

  it('says when a search matches nothing, and clears it', async () => {
    mockEntries = [entry()];
    await show(<EntriesScreen onOpen={jest.fn()} />);
    await press('Search and filter');
    await fireEvent.changeText(screen.getByLabelText('Search notes'), 'petrol');
    expect(screen.getByText('No entries match')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Clear filters'));
    expect(screen.getByText('Milk')).toBeOnTheScreen();
  });

  it('shows the month and money you came from Home to see', async () => {
    const before = addDays(`${today.slice(0, 7)}-01`, -1);
    mockEntries = [
      entry({ note: 'Milk', date: before }),
      entry({ id: 'e2', kind: 'income', note: 'Rent in', date: before }),
    ];
    await show(
      <EntriesScreen
        onOpen={jest.fn()}
        request={{ month: before.slice(0, 7), kind: 'out', at: '1' }}
      />,
    );
    expect(screen.getByText('Milk')).toBeOnTheScreen();
    expect(screen.queryByText('Rent in')).toBeNull();
    expect(screen.getByRole('button', { name: 'Money out' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Next month' })).toBeEnabled();
    await press('All');
    expect(screen.getByText('Rent in')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Money out' })).toBeNull();
  });

  it('searches every month, not only the one on screen', async () => {
    mockEntries = [entry({ id: 'old', note: 'Petrol', date: '2020-03-05' })];
    await show(<EntriesScreen onOpen={jest.fn()} />);
    expect(screen.queryByText('Petrol')).toBeNull();
    await press('Search and filter');
    await fireEvent.changeText(screen.getByLabelText('Search notes'), 'petr');
    expect(screen.getByText('Petrol')).toBeOnTheScreen();
    expect(screen.getByText('Searching every month.')).toBeOnTheScreen();
  });

  it('goes straight back to this month', async () => {
    mockEntries = [entry()];
    await show(<EntriesScreen onOpen={jest.fn()} />);
    expect(screen.queryByLabelText('This month')).toBeNull();
    await press('Previous month');
    await press('Previous month');
    await press('This month');
    expect(screen.getByText('Milk')).toBeOnTheScreen();
  });

  it('offers to add an entry when a month is empty', async () => {
    await show(<EntriesScreen onOpen={jest.fn()} />);
    expect(screen.queryByLabelText('Amount: empty')).toBeNull();
    await press('Add entry');
    expect(screen.getByLabelText('Amount: empty')).toBeOnTheScreen();
  });

  it('dates an entry added from a past month in that month', async () => {
    await show(<EntriesScreen onOpen={jest.fn()} />);
    await press('Previous month');
    await press('Add entry');
    await type(['5']);
    await press('Rent');
    const lastDay = addDays(`${today.slice(0, 7)}-01`, -1);
    expect(mockWrites.create).toHaveBeenCalledWith(
      'entries',
      expect.objectContaining({ date: lastDay }),
    );
  });

  it('keeps search and categories behind one button, and drops them when closed', async () => {
    mockEntries = [entry()];
    await show(<EntriesScreen onOpen={jest.fn()} />);
    expect(screen.queryByLabelText('Search notes')).toBeNull();
    await press('Search and filter');
    await fireEvent.changeText(screen.getByLabelText('Search notes'), 'petrol');
    await press('Close search and filter');
    expect(screen.queryByLabelText('Search notes')).toBeNull();
    expect(screen.getByText('Milk')).toBeOnTheScreen();
  });
});

describe('Edit entry', () => {
  it('keeps your choice when you tap the kind that is already selected', async () => {
    mockEntries = [entry()];
    await show(<EntryEditScreen id="e1" onDone={jest.fn()} />);
    await press('Rent');
    await press('Expense');
    await fireEvent.press(screen.getByText('Save entry'));
    expect(mockWrites.update).toHaveBeenCalledWith(
      'entries',
      'e1',
      expect.objectContaining({ categoryId: 'rent' }),
    );
  });

  it('saves and leaves once, even after a double tap', async () => {
    mockEntries = [entry()];
    const onDone = jest.fn();
    await show(<EntryEditScreen id="e1" onDone={onDone} />);
    await fireEvent.press(screen.getByText('Save entry'));
    await fireEvent.press(screen.getByText('Save entry'));
    expect(mockWrites.update).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('deletes and leaves once', async () => {
    mockEntries = [entry()];
    const onDone = jest.fn();
    await show(<EntryEditScreen id="e1" onDone={onDone} />);
    await fireEvent.press(screen.getByText('Delete'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(mockWrites.remove).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('saves a new amount and category', async () => {
    mockEntries = [entry()];
    const onDone = jest.fn();
    await show(<EntryEditScreen id="e1" onDone={onDone} />);
    await press('Delete last digit');
    await press('9');
    await press('Rent');
    await fireEvent.press(screen.getByText('Save entry'));
    expect(mockWrites.update).toHaveBeenCalledWith('entries', 'e1', {
      kind: 'expense',
      amountPaise: 45_059,
      date: today,
      note: 'Milk',
      categoryId: 'rent',
      assetId: null,
      liabilityId: null,
    });
    expect(onDone).toHaveBeenCalled();
  });

  it('wants a new target after the kind changes', async () => {
    mockEntries = [entry()];
    await show(<EntryEditScreen id="e1" onDone={jest.fn()} />);
    await press('Income');
    await fireEvent.press(screen.getByText('Save entry'));
    expect(screen.getByText('Choose what this was for.')).toBeOnTheScreen();
    expect(mockWrites.update).not.toHaveBeenCalled();
  });

  it('says so if the entry is gone', async () => {
    await show(<EntryEditScreen id="missing" onDone={jest.fn()} />);
    expect(screen.getByText('This entry was deleted')).toBeOnTheScreen();
  });
});

describe('Quick add, paying a loan', () => {
  const loan = (over: object = {}) => ({
    id: 'bike',
    name: 'Bike loan',
    monthlyPaymentPaise: 450_000,
    balancePaise: 9_000_000,
    balanceAsOf: addDays(today, -30),
    endsOn: null,
    isActive: true,
    deletedAt: null,
    ...over,
  });
  const openEmi = async () => {
    await show(<QuickAddForm onSaved={jest.fn()} />);
    await press('EMI');
    await type(['5']);
  };

  it('does not offer a loan that is paid off or has ended', async () => {
    mockLoans = [
      loan({ id: 'paid', name: 'Paid loan', balancePaise: 0 }),
      loan({ id: 'over', name: 'Ended loan', endsOn: addDays(today, -1) }),
      loan(),
    ];
    await openEmi();
    expect(screen.getByLabelText('Bike loan')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Paid loan')).toBeNull();
    expect(screen.queryByLabelText('Ended loan')).toBeNull();
  });

  it('says so when the balance you typed already includes the payment', async () => {
    mockLoans = [loan({ balanceAsOf: today })];
    await openEmi();
    await press('Bike loan');
    expect(
      screen.getByText(/EMI saved\. The balance from today already includes it/),
    ).toBeOnTheScreen();
  });
});

describe('Repeating entries', () => {
  it('leaves skipped and pending entries out of the last entries', async () => {
    mockEntries = [entry({ status: 'skipped' })];
    await show(<QuickAddForm onSaved={jest.fn()} />);
    expect(screen.queryByText('Last entries')).toBeNull();
  });

  const edit = () => <EntryEditScreen id="e1" onDone={jest.fn()} />;

  it('confirms a pending entry by saving it', async () => {
    mockEntries = [entry({ status: 'pending' })];
    await show(edit());
    expect(screen.queryByLabelText('Repeat monthly')).toBeNull();
    await press('Save and confirm');
    expect(mockWrites.update).toHaveBeenCalledWith(
      'entries',
      'e1',
      expect.objectContaining({ status: 'confirmed' }),
    );
  });

  it('says when your cash balance already includes what you confirm', async () => {
    mockEntries = [entry({ status: 'pending', date: addDays(today, -4) })];
    mockSnapshots = [{ date: today }];
    await show(edit());
    await press('Save and confirm');
    mockSnapshots = [];
    expect(
      screen.getByText('Entry confirmed. The balance from today already includes it'),
    ).toBeOnTheScreen();
  });

  it('does not count a skipped entry just because you edit it', async () => {
    mockEntries = [entry({ status: 'skipped' })];
    await show(edit());
    await press('Save entry');
    expect(mockWrites.update).toHaveBeenCalledWith(
      'entries',
      'e1',
      expect.not.objectContaining({ status: expect.anything() }),
    );
  });

  it('counts a skipped entry when you say so', async () => {
    mockEntries = [entry({ status: 'skipped' })];
    await show(edit());
    await press('Save and confirm');
    expect(mockWrites.update).toHaveBeenCalledWith(
      'entries',
      'e1',
      expect.objectContaining({ status: 'confirmed' }),
    );
  });

  it('says an entry was confirmed when that is what you asked for', async () => {
    mockEntries = [entry({ status: 'pending' })];
    await show(edit());
    await press('Save and confirm');
    expect(screen.getByText('Entry confirmed')).toBeOnTheScreen();
  });

  it('makes a rule from an entry, and links the two', async () => {
    mockEntries = [entry({ recurringRuleId: null })];
    await show(edit());
    await press('Repeat monthly');
    expect(mockWrites.create).toHaveBeenCalledWith(
      'recurringRules',
      expect.objectContaining({ amountPaise: 45_050, categoryId: 'food', note: 'Milk' }),
    );
    expect(mockWrites.update).toHaveBeenCalledWith('entries', 'e1', {
      recurringRuleId: 'new-id',
    });
  });

  it('makes only one rule when linking the entry fails and you try again', async () => {
    mockEntries = [entry({ recurringRuleId: null })];
    mockWrites.create.mockClear();
    mockWrites.update.mockRejectedValueOnce(new Error('disk full'));
    await show(edit());
    await press('Repeat monthly');
    await press('Repeat monthly');
    expect(mockWrites.create).toHaveBeenCalledTimes(1);
    expect(mockWrites.update).toHaveBeenLastCalledWith('entries', 'e1', {
      recurringRuleId: 'new-id',
    });
  });

  it('marks a pending entry in the list, without counting it', async () => {
    mockEntries = [entry({ status: 'pending' })];
    await show(<EntriesScreen onOpen={jest.fn()} />);
    expect(screen.getByText('To confirm: Milk')).toBeOnTheScreen();
  });
});

describe('Entries over a month change', () => {
  afterEach(() => jest.useRealTimers());

  it('moves on to the new month with the calendar', async () => {
    jest.useFakeTimers({ now: new Date(2027, 0, 31, 12) });
    const listen = jest.spyOn(AppState, 'addEventListener');
    await show(<EntriesScreen onOpen={jest.fn()} />);
    expect(screen.getByText('January 2027')).toBeOnTheScreen();

    jest.setSystemTime(new Date(2027, 1, 1, 9));
    await act(async () => {
      for (const [, listener] of listen.mock.calls) listener('active');
    });
    expect(screen.getByText('February 2027')).toBeOnTheScreen();
    listen.mockRestore();
  });
});
