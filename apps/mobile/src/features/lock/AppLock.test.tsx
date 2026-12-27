import { act, fireEvent, screen } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { renderWithTheme } from '@/test/render';
import { ToastProvider } from '@/ui';

import { AppLock, LOCK_AFTER_MS } from './AppLock';
import { PinSetup } from './PinSetup';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

let mockStored: string | null = null;
let mockTries: string | null = null;
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => (key === 'app_lock_pin' ? mockStored : mockTries)),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    if (key === 'app_lock_pin') mockStored = value;
    else mockTries = value;
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    if (key === 'app_lock_pin') mockStored = null;
    else mockTries = null;
  }),
}));
jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn(async () => {}),
  allowScreenCaptureAsync: jest.fn(async () => {}),
}));
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: false })),
}));

const listeners: ((state: AppStateStatus) => void)[] = [];
const go = (state: AppStateStatus) => act(async () => listeners.forEach((l) => l(state)));

beforeEach(() => {
  jest.clearAllMocks();
  mockStored = null;
  mockTries = null;
  listeners.length = 0;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.push(listener);
    return { remove: () => listeners.splice(listeners.indexOf(listener), 1) } as never;
  });
});
afterEach(() => jest.restoreAllMocks());

const show = (child = <Text>Your money</Text>) =>
  renderWithTheme(
    <ToastProvider>
      <AppLock>{child}</AppLock>
    </ToastProvider>,
  );
const pinField = () => screen.getByLabelText('PIN');

it('opens straight away with no lock', async () => {
  await show();
  expect(screen.getByText('Your money')).toBeOnTheScreen();
  expect(ScreenCapture.allowScreenCaptureAsync).toHaveBeenCalled();
});

it('shows nothing of the app until the PIN is typed', async () => {
  mockStored = '2580';
  await show();
  expect(screen.queryByText('Your money')).toBeNull();
  expect(ScreenCapture.preventScreenCaptureAsync).toHaveBeenCalled();

  await fireEvent.changeText(pinField(), '1111');
  await fireEvent.press(screen.getByLabelText('Unlock'));
  expect(screen.getByText("That PIN isn't right.")).toBeOnTheScreen();

  await fireEvent.changeText(pinField(), '2580');
  expect(screen.getByText('Your money')).toBeOnTheScreen();
});

it('makes you wait after five wrong PINs, even if the app is closed in between', async () => {
  mockStored = '2580';
  const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
  const { unmount } = await show();
  await fireEvent.changeText(pinField(), '1111');
  // Deleting and typing again is a guess too, with no button pressed.
  for (const pin of ['1112', '1113', '1114', '1115', '1116']) {
    await fireEvent.changeText(pinField(), pin);
  }
  expect(screen.getByText(/Too many wrong PINs. Wait 30 seconds/)).toBeOnTheScreen();
  await unmount();

  await show();
  expect(await screen.findByText(/Too many wrong PINs/)).toBeOnTheScreen();
  expect(pinField().props.editable).toBe(false);
  await fireEvent.changeText(pinField(), '2580');
  expect(screen.queryByText('Your money')).toBeNull();
  await screen.unmount();

  now.mockReturnValue(1_000_000 + 31_000);
  await show();
  await fireEvent.changeText(pinField(), '2580');
  expect(screen.getByText('Your money')).toBeOnTheScreen();
  expect(mockTries).toBeNull();
});

it('opens with a fingerprint', async () => {
  mockStored = '2580';
  jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValueOnce(true);
  jest.mocked(LocalAuthentication.isEnrolledAsync).mockResolvedValueOnce(true);
  jest.mocked(LocalAuthentication.authenticateAsync).mockResolvedValueOnce({ success: true });
  await show();
  expect(screen.getByText('Your money')).toBeOnTheScreen();
});

it('locks again after a minute away, and not sooner', async () => {
  mockStored = '2580';
  const now = jest.spyOn(Date, 'now').mockReturnValue(0);
  await show();
  await fireEvent.changeText(pinField(), '2580');

  await go('background');
  now.mockReturnValue(LOCK_AFTER_MS - 1);
  await go('active');
  expect(screen.queryByLabelText('PIN')).toBeNull();

  await go('background');
  now.mockReturnValue(LOCK_AFTER_MS * 3);
  await go('active');
  expect(pinField()).toBeOnTheScreen();
});

it("lets the phone's own lock reset a forgotten PIN", async () => {
  mockStored = '2580';
  await show();
  await fireEvent.press(screen.getByLabelText('Forgot PIN?'));
  expect(screen.queryByText('Your money')).toBeNull();
  // A phone with no screen lock has to be told the way out.
  expect(screen.getByText(/set one in your phone's settings/i)).toBeOnTheScreen();

  jest.mocked(LocalAuthentication.authenticateAsync).mockResolvedValueOnce({ success: true });
  await fireEvent.press(screen.getByLabelText('Forgot PIN?'));
  expect(screen.getByText('Your money')).toBeOnTheScreen();
  expect(mockStored).toBeNull();
});

it('turns on with a PIN typed the same twice', async () => {
  const onDone = jest.fn();
  await show(<PinSetup onDone={onDone} />);
  const set = async (pin: string, again: string) => {
    await fireEvent.changeText(screen.getByLabelText('New PIN'), pin);
    await fireEvent.changeText(screen.getByLabelText('Type it again'), again);
    await fireEvent.press(screen.getByLabelText('Turn on app lock'));
  };

  await set('12', '12');
  expect(screen.getByText('Use 4 to 8 digits.')).toBeOnTheScreen();
  await set('2580', '2581');
  expect(screen.getByText("The two PINs don't match.")).toBeOnTheScreen();
  expect(mockStored).toBeNull();

  await set('2580', '2580');
  expect(mockStored).toBe('2580');
  expect(onDone).toHaveBeenCalled();
});

it('counts a mistyped PIN once, however it is deleted', async () => {
  mockStored = '25802580';
  await show();
  const typeOut = async (pin: string) => {
    for (let n = 1; n <= pin.length; n++) await fireEvent.changeText(pinField(), pin.slice(0, n));
  };
  const deleteAll = async (pin: string) => {
    for (let n = pin.length - 1; n >= 0; n--)
      await fireEvent.changeText(pinField(), pin.slice(0, n));
  };
  for (let n = 1; n <= 4; n++) {
    await typeOut('25802581');
    await deleteAll('25802581');
    expect(JSON.parse(mockTries ?? '')).toEqual({ wrong: n, until: 0 });
  }
  expect(screen.queryByText(/Too many wrong PINs/)).toBeNull();
  await typeOut('25802580');
  expect(screen.getByText('Your money')).toBeOnTheScreen();
});

it('still counts each PIN tried by changing only its last digit', async () => {
  mockStored = '2580';
  await show();
  for (const pin of ['1111', '111', '1112', '111', '1113', '111', '1114', '111', '1115', '111']) {
    await fireEvent.changeText(pinField(), pin);
  }
  expect(screen.getByText(/Too many wrong PINs/)).toBeOnTheScreen();
});

it('counts the wait down, then lets you type again', async () => {
  jest.useFakeTimers();
  try {
    mockStored = '2580';
    mockTries = JSON.stringify({ wrong: 5, until: Date.now() + 30_000 });
    await show();
    expect(screen.getByText(/Wait 30 seconds/)).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(15_000));
    expect(screen.getByText(/Wait 20 seconds/)).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(16_000));
    expect(screen.queryByText(/Too many wrong PINs/)).toBeNull();
    expect(pinField().props.editable).toBe(true);
  } finally {
    jest.useRealTimers();
  }
});
