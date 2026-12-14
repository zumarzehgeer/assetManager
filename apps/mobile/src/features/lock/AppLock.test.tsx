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
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => mockStored),
  setItemAsync: jest.fn(async (_key: string, value: string) => {
    mockStored = value;
  }),
  deleteItemAsync: jest.fn(async () => {
    mockStored = null;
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
