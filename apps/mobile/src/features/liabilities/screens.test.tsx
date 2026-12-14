/** The loan screens against a stand-in database. */
import { addMonths, localDate, monthOf } from '@asset-manager/core';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';
import { ToastProvider } from '@/ui';

import { LiabilitiesScreen } from './LiabilitiesScreen';
import { LiabilityFormScreen } from './LiabilityFormScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const mockWrites = {
  create: jest.fn(async (..._args: unknown[]) => 'new-id'),
  update: jest.fn(async () => {}),
  remove: jest.fn(async () => {}),
};
let mockLoans: object[] = [];
const mockPayments: object[] = [];

jest.mock('@/db', () => ({
  getWrites: () => mockWrites,
  useLiabilities: () => mockLoans,
  useLiabilityPayments: () => mockPayments,
  useHasEntries: () => false,
}));

const today = localDate(new Date());
const lastMonth = `${addMonths(monthOf(today), -1)}-01`;

const loan = (over: object = {}) => ({
  id: 'bike',
  name: 'Bike loan',
  monthlyPaymentPaise: 450_000,
  balancePaise: 9_000_000,
  balanceAsOf: lastMonth,
  endsOn: null,
  isActive: true,
  deletedAt: null,
  ...over,
});

const show = (ui: React.ReactElement) => renderWithTheme(<ToastProvider>{ui}</ToastProvider>);
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
const fill = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  jest.clearAllMocks();
  mockLoans = [];
});

describe('Liabilities', () => {
  const list = () => <LiabilitiesScreen onAdd={jest.fn()} onEdit={jest.fn()} />;

  it('logs a payment with the monthly amount already filled in', async () => {
    mockLoans = [loan()];
    await show(list());
    await press('Log payment');
    await press('Save payment');
    expect(mockWrites.create).toHaveBeenCalledWith(
      'entries',
      expect.objectContaining({
        kind: 'liability_payment',
        liabilityId: 'bike',
        amountPaise: 450_000,
        date: today,
      }),
    );
    expect(screen.getByText('Payment saved')).toBeOnTheScreen();
  });

  it('says so when a payment is already in the balance you entered', async () => {
    mockLoans = [loan({ balanceAsOf: today })];
    await show(list());
    await press('Log payment');
    await press('Save payment');
    expect(screen.getByText(/already includes it/)).toBeOnTheScreen();
  });

  it('writes the month properly in that message', async () => {
    mockLoans = [loan({ balanceAsOf: '2099-12-05' })];
    await show(list());
    await press('Log payment');
    await press('Save payment');
    expect(screen.getByText(/from 5 Dec 2099 already/)).toBeOnTheScreen();
  });

  it('lets you correct a loan that only looks paid off', async () => {
    mockLoans = [loan({ balancePaise: 0 })];
    await show(list());
    expect(screen.getByText('Paid off')).toBeOnTheScreen();
    await press('Correct balance');
    await press('Delete last digit');
    await press('5');
    await press('Save balance');
    expect(mockWrites.update).toHaveBeenCalledWith('liabilities', 'bike', {
      balancePaise: 500,
      balanceAsOf: today,
    });
  });

  it('corrects the balance as of today', async () => {
    mockLoans = [loan()];
    await show(list());
    await press('Correct balance');
    await press('Delete last digit');
    await press('Save balance');
    expect(mockWrites.update).toHaveBeenCalledWith('liabilities', 'bike', {
      balancePaise: 900_000,
      balanceAsOf: today,
    });
  });

  it('keeps finished loans out of the monthly total', async () => {
    mockLoans = [loan(), loan({ id: 'old', name: 'Old loan', isActive: false })];
    await show(list());
    expect(screen.getByLabelText('4500 rupees')).toBeOnTheScreen();
    expect(screen.getByText('Marked finished')).toBeOnTheScreen();
  });
});

describe('Adding a loan', () => {
  it('saves the balance as of today', async () => {
    await show(<LiabilityFormScreen onDone={jest.fn()} />);
    await fill('Name', 'Phone EMI');
    await fill('Payment each month, in rupees', '2000');
    await fill('Balance left today, in rupees', '12000');
    await press('Save loan');
    expect(mockWrites.create).toHaveBeenCalledWith('liabilities', {
      name: 'Phone EMI',
      monthlyPaymentPaise: 200_000,
      balancePaise: 1_200_000,
      balanceAsOf: today,
      endsOn: null,
      isActive: true,
    });
  });
});
