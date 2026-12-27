import { PLAY_SUBSCRIPTIONS_URL } from '@asset-manager/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { renderWithTheme } from '@/test/render';
import { ToastProvider } from '@/ui';

import { BillingContext, OFF, type Billing } from './billing';
import { PaywallScreen } from './PaywallScreen';
import type { Plan } from './store';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const monthly: Plan = { id: 'm', period: 'monthly', price: '₹100.00', trialDays: 7 };
const yearly: Plan = { id: 'y', period: 'yearly', price: '₹799.00', trialDays: null };

function billing(over: Partial<Billing> = {}): Billing {
  return {
    ...OFF,
    available: true,
    pro: false,
    plans: jest.fn(async () => [monthly, yearly]),
    buy: jest.fn(async () => ({ done: false as const, pending: false })),
    restore: jest.fn(async () => ({ active: false, expiresAt: null, trial: false, renews: false })),
    ...over,
  };
}
const show = (value: Billing) =>
  renderWithTheme(
    <ToastProvider>
      <BillingContext.Provider value={value}>
        <PaywallScreen onClose={jest.fn()} />
      </BillingContext.Provider>
    </ToastProvider>,
  );
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));

it('says so when this build has no Pro', async () => {
  await renderWithTheme(
    <ToastProvider>
      <PaywallScreen onClose={jest.fn()} />
    </ToastProvider>,
  );
  expect(screen.getByText('Pro is not part of this version')).toBeTruthy();
});

it('lists the plans at Play’s prices, the year first, and the trial', async () => {
  await show(billing());
  await waitFor(() => expect(screen.getByLabelText('Yearly, ₹799.00')).toBeTruthy());
  expect(screen.getByLabelText('Monthly, ₹100.00')).toBeTruthy();
  expect(
    screen.getByText('7-day free trial for new subscribers, then ₹100.00 a month'),
  ).toBeTruthy();
});

it('buys the plan that was tapped', async () => {
  const value = billing();
  await show(value);
  await waitFor(() => expect(screen.getByLabelText('Monthly, ₹100.00')).toBeTruthy());
  await press('Monthly, ₹100.00');
  expect(value.buy).toHaveBeenCalledWith('m');
});

it('says when a payment is still going through, instead of asking to try again', async () => {
  await show(billing({ buy: jest.fn(async () => ({ done: false as const, pending: true })) }));
  await waitFor(() => expect(screen.getByLabelText('Monthly, ₹100.00')).toBeTruthy());
  await press('Monthly, ₹100.00');
  expect(await screen.findByText(/still going through/)).toBeTruthy();
  expect(screen.queryByText(/did not go through/)).toBeNull();
});

it('says when the purchase did not go through', async () => {
  const value = billing({
    buy: jest.fn(async () => {
      throw new Error('store down');
    }),
  });
  await show(value);
  await waitFor(() => expect(screen.getByLabelText('Monthly, ₹100.00')).toBeTruthy());
  await press('Monthly, ₹100.00');
  expect(await screen.findByText(/did not go through/)).toBeTruthy();
});

it('offers a retry when the plans could not load', async () => {
  const plans = jest
    .fn<Promise<Plan[]>, []>()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue([monthly]);
  await show(billing({ plans }));
  expect(await screen.findByText(/Could not load the plans/)).toBeTruthy();
  await press('Try again');
  await waitFor(() => expect(screen.getByLabelText('Monthly, ₹100.00')).toBeTruthy());
});

it('restores purchases', async () => {
  const value = billing();
  await show(value);
  await press('Restore purchases');
  expect(value.restore).toHaveBeenCalled();
  expect(await screen.findByText('No purchases to restore')).toBeTruthy();
});

it('shows a subscriber their plan and a way to manage it', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  const value = billing({
    pro: true,
    subscribed: true,
    state: { active: true, expiresAt: Date.UTC(2027, 0, 15, 12), trial: true, renews: true },
  });
  await show(value);
  expect(screen.getByText('You have Pro')).toBeTruthy();
  expect(screen.getByText(/free trial.*Renews on 15 January 2027/)).toBeTruthy();
  expect(value.plans).not.toHaveBeenCalled();
  await press('Manage in Google Play');
  expect(open).toHaveBeenCalledWith(PLAY_SUBSCRIPTIONS_URL);
});
