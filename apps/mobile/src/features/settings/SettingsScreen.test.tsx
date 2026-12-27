import { localDate } from '@asset-manager/core';
import { fireEvent, screen } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';

import { AppLock } from '@/features/lock';
import { renderWithTheme } from '@/test/render';
import { ToastProvider } from '@/ui';

import { SettingsScreen } from './SettingsScreen';
import { shareExport } from './shareExport';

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
jest.mock('./shareExport', () => ({ shareExport: jest.fn(async () => {}) }));

let mockLastExport: string | null = null;
let mockTiedTo: string | null = null;
let mockLastSynced: string | null = null;
const mockSetSetting = jest.fn(async () => {});
jest.mock('@/db', () => ({
  LAST_EXPORT: 'last_export',
  LAST_SYNCED: 'last_synced',
  SYNC_ACCOUNT: 'sync_account',
  THEME: 'theme',
  useSetting: (key: string) =>
    key === 'sync_account' ? mockTiedTo : key === 'last_synced' ? mockLastSynced : mockLastExport,
  setSetting: (...args: unknown[]) => mockSetSetting(...(args as [])),
}));

const today = localDate(new Date());
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
const fill = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  jest.clearAllMocks();
  mockStored = null;
  mockTries = null;
  mockLastExport = null;
  mockTiedTo = null;
  mockLastSynced = null;
});

async function show(pin: string | null = null) {
  mockStored = pin;
  await renderWithTheme(
    <ToastProvider>
      <AppLock>
        <SettingsScreen onOpenPro={jest.fn()} />
      </AppLock>
    </ToastProvider>,
  );
  if (pin) await fill('PIN', pin);
}
const turnOff = () => fireEvent(screen.getByLabelText('Lock the app'), 'valueChange', false);

it('asks for the PIN before turning the lock off', async () => {
  await show('2580');
  await turnOff();
  expect(mockStored).toBe('2580');
  await fill('Current PIN', '1111');
  expect(mockStored).toBe('2580');
  await fill('Current PIN', '2580');
  expect(mockStored).toBeNull();
});

it('takes a fingerprint instead of the PIN, and forgets the wrong ones', async () => {
  await show('2580');
  mockTries = JSON.stringify({ wrong: 3, until: 0 });
  jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValueOnce(true);
  jest.mocked(LocalAuthentication.isEnrolledAsync).mockResolvedValueOnce(true);
  jest.mocked(LocalAuthentication.authenticateAsync).mockResolvedValueOnce({ success: true });
  await turnOff();
  expect(mockStored).toBeNull();
  expect(mockTries).toBeNull();
});

it('lets the phone’s own lock stand in for a forgotten PIN', async () => {
  await show('2580');
  await turnOff();
  jest.mocked(LocalAuthentication.authenticateAsync).mockResolvedValueOnce({ success: true });
  await press('Forgot PIN?');
  expect(mockStored).toBeNull();
});

it('changes the PIN once you have given the old one', async () => {
  await show('2580');
  await press('Change PIN');
  expect(screen.queryByLabelText('New PIN')).toBeNull();
  await fill('Current PIN', '2580');
  await fill('New PIN', '1357');
  await fill('Type it again', '1357');
  await press('Save new PIN');
  expect(mockStored).toBe('1357');
  expect(screen.getByText('PIN changed')).toBeOnTheScreen();
});

it('offers no PIN change without a lock', async () => {
  await show();
  expect(screen.queryByLabelText('Change PIN')).toBeNull();
});

it('says where your data is', async () => {
  await show();
  expect(screen.getByText(/^Everything stays on this phone\./)).toBeOnTheScreen();
  // Signed up, but nothing is sent until the email is confirmed.
  mockTiedTo = 'me';
  await screen.unmount();
  await show();
  expect(screen.getByText(/^Everything stays on this phone\./)).toBeOnTheScreen();
  mockLastSynced = '2026-12-01T00:00:00.000Z';
  await screen.unmount();
  await show();
  expect(screen.getByText(/with a copy in your account on our server/)).toBeOnTheScreen();
  expect(screen.queryByText(/Everything stays/)).toBeNull();
});

it('remembers the day you exported', async () => {
  await show();
  expect(screen.getByText('Not exported yet.')).toBeOnTheScreen();
  await press('Export to CSV');
  expect(mockSetSetting).toHaveBeenCalledWith('last_export', today);
});

it('does not count an export that failed', async () => {
  jest.mocked(shareExport).mockRejectedValueOnce(new Error('disk full'));
  await show();
  await press('Export to CSV');
  expect(mockSetSetting).not.toHaveBeenCalled();
});

it('shows when you last exported', async () => {
  mockLastExport = today;
  await show();
  expect(screen.getByText('Last export: Today.')).toBeOnTheScreen();
});
