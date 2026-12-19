/** The four Phase 4b screens against a stand-in database. */
import { addDays, localDate } from '@asset-manager/core';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

import { EssentialsScreen } from '@/features/essentials';
import { HomeScreen } from '@/features/home';
import { RunwayScreen } from '@/features/runway';
import { renderWithTheme } from '@/test/render';
import { ToastProvider } from '@/ui';

import { OnboardingScreen } from './OnboardingScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const mockWrites = {
  create: jest.fn(async () => 'new-id'),
  update: jest.fn(async () => {}),
};
const mockSetSetting = jest.fn(async () => {});
let mockCategories: object[] = [];
let mockEntries: object[] = [];
let mockSnapshots: object[] = [];
let mockRules: object[] = [];
let mockAssets: object[] = [];
let mockLoans: object[] = [];
let mockFirstDate: string | null = null;
let mockLastExport: string | null = null;

jest.mock('@/features/lock', () => ({
  useAppLock: () => ({ enabled: false }),
  PinSetup: () => null,
}));

jest.mock('@/db', () => {
  const none: never[] = [];
  return {
    ONBOARDING_DONE: 'onboarding_done',
    getWrites: () => mockWrites,
    setSetting: (...args: unknown[]) => mockSetSetting(...(args as [])),
    useCategories: () => mockCategories,
    useEntriesSince: () => mockEntries,
    useCashSnapshots: () => mockSnapshots,
    useFirstHistoryDate: () => mockFirstDate,
    LAST_EXPORT: 'last_export',
    useSetting: () => mockLastExport,
    useLiabilities: () => mockLoans,
    useLiabilityPayments: () => none,
    useAssets: () => mockAssets,
    usePendingEntries: () => none,
    useRecurringRules: () => mockRules,
  };
});

const today = localDate(new Date());
const category = (id: string, name: string, over: object = {}) => ({
  id,
  name,
  kind: 'expense',
  icon: 'house',
  isEssential: false,
  monthlyBudgetPaise: null,
  archived: false,
  deletedAt: null,
  sortOrder: 0,
  ...over,
});
const snapshot = (over: object = {}) => ({
  id: 's1',
  date: today,
  amountPaise: 6_000_000,
  createdAt: `${today}T10:00:00.000Z`,
  deletedAt: null,
  ...over,
});

/** Logged today, after the snapshot. */
const expense = (categoryId: string, amountPaise: number) => ({
  id: `${categoryId}-${amountPaise}`,
  kind: 'expense',
  amountPaise,
  date: today,
  status: 'confirmed',
  categoryId,
  assetId: null,
  liabilityId: null,
  createdAt: `${today}T11:00:00.000Z`,
  deletedAt: null,
});

const show = (ui: React.ReactElement) => renderWithTheme(<ToastProvider>{ui}</ToastProvider>);
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
async function type(keys: string[]) {
  for (const key of keys) await press(key);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockEntries = [];
  mockSnapshots = [];
  mockRules = [];
  mockAssets = [];
  mockLoans = [];
  mockFirstDate = null;
  mockLastExport = null;
  mockCategories = [
    category('rent', 'Rent', { isEssential: true, monthlyBudgetPaise: 1_000_000 }),
    category('fun', 'Eating out'),
  ];
});

describe('Onboarding', () => {
  it('saves your essentials and balance, then leaves', async () => {
    const onDone = jest.fn();
    await show(<OnboardingScreen onDone={onDone} />);
    await fireEvent.changeText(screen.getByLabelText('Rent a month, in rupees'), '12000');
    await press('Eating out');
    await press('Next');
    await type(['5', '0', 'Double zero']);
    await press('Next');
    await press('Skip the lock');

    expect(mockWrites.update).toHaveBeenCalledWith('categories', 'rent', {
      isEssential: true,
      monthlyBudgetPaise: 1_200_000,
    });
    expect(mockWrites.update).toHaveBeenCalledWith('categories', 'fun', {
      isEssential: true,
      monthlyBudgetPaise: null,
    });
    expect(mockWrites.create).toHaveBeenCalledWith('cashSnapshots', {
      date: today,
      amountPaise: 500_000,
      note: null,
    });
    expect(mockSetSetting).toHaveBeenCalledWith('onboarding_done', 'yes');
    expect(onDone).toHaveBeenCalled();
  });

  it('changes nothing when you skip it', async () => {
    const onDone = jest.fn();
    await show(<OnboardingScreen onDone={onDone} />);
    await press('Skip setup');
    expect(mockWrites.update).not.toHaveBeenCalled();
    expect(mockWrites.create).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });

  it('will not move on with an amount that is not a number', async () => {
    await show(<OnboardingScreen onDone={jest.fn()} />);
    await fireEvent.changeText(screen.getByLabelText('Rent a month, in rupees'), 'lots');
    await press('Next');
    expect(screen.getByText('Type a number, like 12000')).toBeOnTheScreen();
    expect(screen.queryByText('What do you have today?')).toBeNull();
  });

  it("goes back a step, not out of the app, on the phone's Back button", async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await show(<OnboardingScreen onDone={jest.fn()} />);
    await press('Next');
    const onBack = listen.mock.calls.at(-1)?.[1];
    let handled: unknown;
    await act(async () => {
      handled = onBack?.({} as never);
    });
    expect(handled).toBe(true);
    expect(screen.getByText("What can't you cut?")).toBeOnTheScreen();
    listen.mockRestore();
  });

  it('lets you try again after a failed save', async () => {
    const onDone = jest.fn();
    mockSetSetting.mockRejectedValueOnce(new Error('disk full'));
    await show(<OnboardingScreen onDone={onDone} />);
    await press('Next');
    await type(['5']);
    await press('Next');
    await press('Skip the lock');
    expect(screen.getByRole('alert')).toBeOnTheScreen();
    await press('Skip the lock');
    expect(onDone).toHaveBeenCalled();
  });
});

describe('Home', () => {
  const go = {
    onSetUpEssentials: jest.fn(),
    onOpenEntry: jest.fn(),
    onOpenRunway: jest.fn(),
    onOpenMoney: jest.fn(),
    onOpenEssential: jest.fn(),
    onOpenLiabilities: jest.fn(),
    onAddAsset: jest.fn(),
    onOpenBackup: jest.fn(),
  };
  const home = () => <HomeScreen {...go} />;

  it.each([
    ['never exported, a week in', -7, null, true],
    ['never exported, only just started', -6, null, false],
    ['exported over a week ago', -30, -7, true],
    ['exported this week', -30, -6, false],
  ])('reminds you to export: %s', async (_, started, exported, due) => {
    mockFirstDate = addDays(today, started);
    mockLastExport = exported === null ? null : addDays(today, exported);
    await show(home());
    expect(screen.queryByText('Time to back up your data') !== null).toBe(due);
    if (!due) return;
    await fireEvent.press(screen.getByText('Time to back up your data'));
    expect(go.onOpenBackup).toHaveBeenCalled();
  });

  it('opens the entries behind money in and money out, for the month shown', async () => {
    mockEntries = [expense('rent', 45_000)];
    await show(home());
    await press('Money out, minus 450 rupees');
    expect(go.onOpenMoney).toHaveBeenCalledWith('out', today.slice(0, 7));
    await press('Money in, 0 rupees');
    expect(go.onOpenMoney).toHaveBeenCalledWith('income', today.slice(0, 7));
  });

  it('opens an essential from its bar', async () => {
    await show(home());
    await press('Rent, 10000 rupees, not covered yet');
    expect(go.onOpenEssential).toHaveBeenCalledWith('rent');
  });

  it('asks for an asset until there is one, on the current month only', async () => {
    await show(home());
    await press('Add asset');
    expect(go.onAddAsset).toHaveBeenCalled();
    await press('Previous month');
    expect(screen.queryByLabelText('Add asset')).toBeNull();
  });

  it('does not ask once you have an asset', async () => {
    mockAssets = [{ id: 'a', name: 'Room', isActive: true }];
    await show(home());
    expect(screen.queryByLabelText('Add asset')).toBeNull();
  });

  it('links to liabilities only when you owe something', async () => {
    const view = await show(home());
    expect(screen.queryByLabelText('Liabilities')).toBeNull();
    await view.unmount();

    mockLoans = [
      {
        id: 'bike',
        isActive: true,
        balanceAsOf: today,
        balancePaise: 100_000,
        monthlyPaymentPaise: 10_000,
        endsOn: null,
      },
    ];
    await show(home());
    await press('Liabilities');
    expect(go.onOpenLiabilities).toHaveBeenCalled();
  });

  it('opens an essential’s amount straight away when asked to', async () => {
    await show(<EssentialsScreen initialEditingId="rent" />);
    expect(
      screen.getByText('What it costs in a normal month.', { exact: false }),
    ).toBeOnTheScreen();
  });

  it('asks for a balance before it can say how long your cash lasts', async () => {
    await show(home());
    expect(screen.getByText('Enter your cash and bank balance')).toBeOnTheScreen();
  });

  it('says how long the cash lasts, on the current month only', async () => {
    mockSnapshots = [snapshot()];
    await show(home());
    expect(screen.getByText(/About 6 months on essentials alone/)).toBeOnTheScreen();
    await press('Previous month');
    expect(screen.queryByText(/on essentials alone/)).toBeNull();
  });

  it('asks you to update an old balance', async () => {
    mockSnapshots = [snapshot({ date: addDays(today, -40) })];
    await show(home());
    expect(screen.getByText('Update your balance')).toBeOnTheScreen();
  });
});

describe('Runway', () => {
  it('shows cash below zero as below zero', async () => {
    mockSnapshots = [snapshot({ amountPaise: 100_000 })];
    mockEntries = [expense('fun', 600_000)];
    await show(<RunwayScreen onSetUpEssentials={jest.fn()} />);
    expect(screen.getByLabelText('minus 5000 rupees')).toBeOnTheScreen();
  });

  it('still asks for essentials when you are out of cash', async () => {
    mockSnapshots = [snapshot({ amountPaise: 0 })];
    mockCategories = [category('fun', 'Eating out')];
    await show(<RunwayScreen onSetUpEssentials={jest.fn()} />);
    expect(screen.getByLabelText('Choose essentials')).toBeOnTheScreen();
    expect(screen.queryByText('Needed from cash')).toBeNull();
  });

  it('stops counting reliable income from an asset you marked inactive', async () => {
    mockSnapshots = [snapshot()];
    mockRules = [
      {
        kind: 'income',
        amountPaise: 2_000_000,
        isReliable: true,
        isActive: true,
        startDate: today,
        deletedAt: null,
        assetId: 'room',
        liabilityId: null,
      },
    ];
    mockAssets = [{ id: 'room', isActive: false }];
    await show(<RunwayScreen onSetUpEssentials={jest.fn()} />);
    expect(screen.queryByText('Not running down')).toBeNull();
  });

  it('stops counting reliable income from an asset you deleted', async () => {
    mockSnapshots = [snapshot()];
    mockRules = [
      {
        kind: 'income',
        amountPaise: 2_000_000,
        isReliable: true,
        isActive: true,
        startDate: today,
        deletedAt: null,
        assetId: 'gone',
        liabilityId: null,
      },
    ];
    await show(<RunwayScreen onSetUpEssentials={jest.fn()} />);
    expect(screen.queryByText('Not running down')).toBeNull();
  });

  it('saves what you have today', async () => {
    await show(<RunwayScreen onSetUpEssentials={jest.fn()} />);
    await press('Enter balance');
    await type(['9', 'Double zero']);
    await press('Save balance');
    expect(mockWrites.create).toHaveBeenCalledWith('cashSnapshots', {
      date: today,
      amountPaise: 90_000,
      note: null,
    });
  });

  it('sends you to essentials when none are set', async () => {
    mockSnapshots = [snapshot()];
    mockCategories = [category('fun', 'Eating out')];
    const onSetUpEssentials = jest.fn();
    await show(<RunwayScreen onSetUpEssentials={onSetUpEssentials} />);
    await press('Choose essentials');
    expect(onSetUpEssentials).toHaveBeenCalled();
  });
});

describe('Essentials', () => {
  it('counts an archived essential you paid this month, as Home does', async () => {
    mockCategories = [
      category('old', 'Old flat', {
        isEssential: true,
        archived: true,
        monthlyBudgetPaise: 500_000,
      }),
      category('rent', 'Rent', { isEssential: true, monthlyBudgetPaise: 1_000_000 }),
    ];
    mockEntries = [expense('old', 500_000)];
    await show(<EssentialsScreen />);
    expect(screen.getByText('Old flat')).toBeOnTheScreen();
    // The total: both of them.
    expect(screen.getByLabelText('15000 rupees')).toBeOnTheScreen();
  });

  it('leaves out an archived essential you did not pay', async () => {
    mockCategories = [category('old', 'Old flat', { isEssential: true, archived: true })];
    await show(<EssentialsScreen />);
    expect(screen.queryByText('Old flat')).toBeNull();
  });

  it('marks a category as essential', async () => {
    await show(<EssentialsScreen />);
    await press('Eating out');
    expect(mockWrites.update).toHaveBeenCalledWith('categories', 'fun', { isEssential: true });
  });

  it('changes a budget', async () => {
    await show(<EssentialsScreen />);
    await fireEvent.press(screen.getByText('Rent'));
    // The keypad starts from the old budget.
    await press('Delete last digit');
    await press('5');
    await press('Save budget');
    expect(mockWrites.update).toHaveBeenCalledWith('categories', 'rent', {
      monthlyBudgetPaise: 1_000_500,
    });
  });
});
