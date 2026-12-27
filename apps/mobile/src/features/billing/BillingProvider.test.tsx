import { act, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AppState, Text } from 'react-native';

import { renderWithTheme } from '@/test/render';

import { useBilling, type Billing } from './billing';
import { BillingProvider } from './BillingProvider';
import { NO_PRO, serializeCache, type ProState } from './pro';
import type { Plan, Store } from './store';

let mockSaved: string | null | undefined = null;
const mockSetSetting = jest.fn(async (..._args: unknown[]) => {});
jest.mock('@/db', () => ({
  PRO_CACHE: 'pro_cache',
  useSetting: () => mockSaved,
  setSetting: (...args: unknown[]) => mockSetSetting(...args),
}));

const pro: ProState = { active: true, expiresAt: null, trial: false, renews: true };
const plan: Plan = { id: 'monthly', period: 'monthly', price: '₹100.00', trialDays: 7 };

function fakeStore(over: Partial<Store> = {}): Store & { push: (s: ProState) => void } {
  let listener: (s: ProState) => void = () => {};
  return {
    identify: jest.fn(async () => NO_PRO),
    current: jest.fn(async () => NO_PRO),
    plans: jest.fn(async () => [plan]),
    buy: jest.fn(async () => ({ done: true as const, state: pro })),
    restore: jest.fn(async () => pro),
    onChange: jest.fn((l) => {
      listener = l;
      return () => {};
    }),
    push: (s) => listener(s),
    ...over,
  };
}

let latest: Billing;
function Probe() {
  const billing = useBilling();
  useEffect(() => {
    latest = billing;
  });
  return <Text>{billing.pro ? 'pro' : 'free'}</Text>;
}
const show = (store: Store | null) =>
  renderWithTheme(
    <BillingProvider store={store}>
      <Probe />
    </BillingProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockSaved = null;
});

it('opens everything when the build does not sell Pro', async () => {
  await show(null);
  expect(latest).toMatchObject({ available: false, pro: true, subscribed: false });
});

it('starts free and becomes Pro when the store says so', async () => {
  const store = fakeStore({ identify: jest.fn(async () => pro) });
  await show(store);
  expect(screen.getByText('free')).toBeOnTheScreen();
  await act(async () => latest.identify('u1'));
  await waitFor(() => expect(screen.getByText('pro')).toBeOnTheScreen());
  expect(latest.subscribed).toBe(true);
  expect(mockSetSetting).toHaveBeenCalledWith('pro_cache', serializeCache('u1', pro));
});

it('trusts the saved answer while offline', async () => {
  mockSaved = serializeCache('u1', pro);
  const store = fakeStore({
    identify: jest.fn(async () => {
      throw new Error('offline');
    }),
  });
  await show(store);
  await act(async () => latest.identify('u1'));
  expect(screen.getByText('pro')).toBeOnTheScreen();
});

it('stops trusting a saved answer once it has run out', async () => {
  mockSaved = serializeCache('u1', { ...pro, expiresAt: Date.now() - 1000 });
  await show(fakeStore({ identify: jest.fn(() => new Promise<ProState>(() => {})) }));
  await act(async () => latest.identify('u1'));
  expect(screen.getByText('free')).toBeOnTheScreen();
});

it('does not carry one account’s Pro over to the next', async () => {
  mockSaved = serializeCache('u1', pro);
  await show(fakeStore({ identify: jest.fn(() => new Promise<ProState>(() => {})) }));
  await act(async () => latest.identify('u2'));
  expect(screen.getByText('free')).toBeOnTheScreen();
});

it('keeps Pro after signing out, also after a restart offline', async () => {
  const store = fakeStore({ identify: jest.fn(async () => pro) });
  await show(store);
  await act(async () => latest.identify('u1'));
  await act(async () => latest.identify(null));
  expect(store.identify).toHaveBeenLastCalledWith(null, false);
  expect(screen.getByText('pro')).toBeOnTheScreen();
  await screen.unmount();

  mockSaved = serializeCache('u1', pro);
  const offline = jest.fn(async () => {
    throw new Error('offline');
  });
  await show(fakeStore({ identify: offline }));
  await act(async () => latest.identify(null));
  expect(screen.getByText('pro')).toBeOnTheScreen();
});

it('drops Pro with a deleted account, even while offline', async () => {
  const identify = jest.fn<Promise<ProState>, [string | null, boolean?]>(async () => pro);
  await show(fakeStore({ identify }));
  await act(async () => latest.identify('u1'));
  expect(screen.getByText('pro')).toBeOnTheScreen();
  identify.mockRejectedValue(new Error('offline'));
  await act(async () => latest.identify(null, true));
  expect(identify).toHaveBeenLastCalledWith(null, true);
  expect(screen.getByText('free')).toBeOnTheScreen();
  expect(mockSetSetting).toHaveBeenLastCalledWith('pro_cache', serializeCache(null, NO_PRO));
});

it('ignores an answer meant for the account that was signed out', async () => {
  let release: (s: ProState) => void = () => {};
  const store = fakeStore({
    identify: jest.fn((id) =>
      id === 'u1' ? new Promise<ProState>((r) => (release = r)) : Promise.resolve(NO_PRO),
    ),
  });
  await show(store);
  await act(async () => latest.identify('u1'));
  await act(async () => latest.identify(null));
  await act(async () => release(pro));
  expect(screen.getByText('free')).toBeOnTheScreen();
});

it('follows changes the store pushes, such as a cancelled subscription ending', async () => {
  const store = fakeStore({ identify: jest.fn(async () => pro) });
  await show(store);
  await act(async () => latest.identify('u1'));
  await waitFor(() => expect(screen.getByText('pro')).toBeOnTheScreen());
  await act(async () => store.push(NO_PRO));
  expect(screen.getByText('free')).toBeOnTheScreen();
});

it('turns on after a purchase, and keeps what it was if the person backs out', async () => {
  const store = fakeStore({ buy: jest.fn(async () => ({ done: false as const, pending: false })) });
  await show(store);
  await act(async () => latest.identify(null));
  await act(async () => {
    await latest.buy('monthly');
  });
  expect(screen.getByText('free')).toBeOnTheScreen();
  (store.buy as jest.Mock).mockResolvedValueOnce({ done: true, state: pro });
  await act(async () => {
    await latest.buy('monthly');
  });
  expect(screen.getByText('pro')).toBeOnTheScreen();
});

describe('the store and the account', () => {
  let foreground: (state: string) => void = () => {};
  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _type: string,
      listener: (state: string) => void,
    ) => {
      foreground = listener;
      return { remove: jest.fn() };
    }) as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('does not believe what the store says before it has switched to the account', async () => {
    let release: (s: ProState) => void = () => {};
    const store = fakeStore({
      identify: jest.fn(() => new Promise<ProState>((r) => (release = r))),
    });
    await show(store);
    await act(async () => latest.identify('u1'));
    // The store is still on the anonymous customer: an event, or a refresh, is about them.
    await act(async () => store.push(pro));
    await act(async () => foreground('active'));
    expect(store.current).not.toHaveBeenCalled();
    expect(screen.getByText('free')).toBeOnTheScreen();
    expect(mockSetSetting).not.toHaveBeenCalled();
    await act(async () => release(NO_PRO));
    expect(mockSetSetting).toHaveBeenCalledWith('pro_cache', serializeCache('u1', NO_PRO));
  });

  it('keeps the saved answer when it could not switch, and tries again on return', async () => {
    mockSaved = serializeCache('u1', pro);
    const identify = jest
      .fn<Promise<ProState>, [string | null]>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(pro);
    const store = fakeStore({ identify, current: jest.fn(async () => pro) });
    await show(store);
    await act(async () => latest.identify('u1'));
    expect(screen.getByText('pro')).toBeOnTheScreen();
    // Still on the anonymous customer, whose answer must not replace this account's.
    await act(async () => foreground('active'));
    expect(store.current).not.toHaveBeenCalled();
    expect(identify).toHaveBeenCalledTimes(2);
    await act(async () => foreground('active'));
    expect(store.current).toHaveBeenCalledTimes(1);
    expect(mockSetSetting).not.toHaveBeenCalledWith('pro_cache', serializeCache('u1', NO_PRO));
  });

  it('waits for the account before buying, and refuses if it is not known', async () => {
    let release: (s: ProState) => void = () => {};
    const store = fakeStore({
      identify: jest.fn(() => new Promise<ProState>((r) => (release = r))),
    });
    await show(store);
    await expect(latest.buy('monthly')).rejects.toThrow();
    await act(async () => latest.identify('u1'));
    let bought: Promise<unknown> = Promise.resolve();
    await act(async () => {
      bought = latest.buy('monthly');
    });
    expect(store.buy).not.toHaveBeenCalled();
    await act(async () => release(NO_PRO));
    await act(async () => {
      await bought;
    });
    expect(store.buy).toHaveBeenCalledWith('monthly');
  });

  it('does not buy for an account that failed to switch', async () => {
    const store = fakeStore({
      identify: jest.fn(async () => {
        throw new Error('offline');
      }),
    });
    await show(store);
    await act(async () => latest.identify('u1'));
    await expect(latest.restore()).rejects.toThrow();
    expect(store.restore).not.toHaveBeenCalled();
  });
});

describe('Pro that runs out', () => {
  let renders = 0;
  function Counted() {
    useEffect(() => {
      renders += 1;
    });
    return <Probe />;
  }
  const showCounted = (store: Store) =>
    renderWithTheme(
      <BillingProvider store={store}>
        <Counted />
      </BillingProvider>,
    );

  beforeEach(() => {
    jest.useFakeTimers();
    renders = 0;
  });
  afterEach(() => jest.useRealTimers());

  it('goes off by itself when its end date passes', async () => {
    mockSaved = serializeCache('u1', { ...pro, expiresAt: Date.now() + 5_000 });
    await showCounted(fakeStore({ identify: jest.fn(() => new Promise<ProState>(() => {})) }));
    await act(async () => latest.identify('u1'));
    expect(screen.getByText('pro')).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(6_500));
    expect(screen.getByText('free')).toBeOnTheScreen();
  });

  it('does not keep re-rendering once it has run out and the store has not answered', async () => {
    mockSaved = serializeCache('u1', { ...pro, expiresAt: Date.now() - 1_000 });
    await showCounted(fakeStore({ identify: jest.fn(() => new Promise<ProState>(() => {})) }));
    await act(async () => latest.identify('u1'));
    const before = renders;
    await act(async () => jest.advanceTimersByTime(30_000));
    expect(renders - before).toBeLessThanOrEqual(1);
  });
});
