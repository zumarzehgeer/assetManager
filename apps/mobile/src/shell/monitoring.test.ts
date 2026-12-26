import * as Sentry from '@sentry/react-native';

import { reportError, startMonitoring } from './monitoring';

jest.mock('@sentry/react-native', () => ({ init: jest.fn(), captureException: jest.fn() }));

const sentry = jest.mocked(Sentry);
const DSN = 'https://key@example.ingest.sentry.io/1';

beforeEach(() => {
  jest.clearAllMocks();
  delete process.env.EXPO_PUBLIC_SENTRY_DSN;
});
afterAll(() => {
  delete process.env.EXPO_PUBLIC_SENTRY_DSN;
});

it('does nothing in a build without a DSN', () => {
  startMonitoring();
  expect(reportError(new Error('x'))).toBe(false);
  expect(sentry.init).not.toHaveBeenCalled();
  expect(sentry.captureException).not.toHaveBeenCalled();
});

it('starts without anything personal, and strips each report', () => {
  process.env.EXPO_PUBLIC_SENTRY_DSN = DSN;
  startMonitoring();
  const options = sentry.init.mock.calls[0]?.[0];
  expect(options).toMatchObject({ dsn: DSN, sendDefaultPii: false, tracesSampleRate: 0 });
  expect(options?.beforeBreadcrumb?.({ message: 'tapped 450' })).toBeNull();
  const sent = options?.beforeSend?.(
    { user: { email: 'a@b.co' }, message: 'Failed for a@b.co' } as never,
    {},
  );
  expect(sent).toEqual({ message: 'Failed for [email]' });
});

it('reports a caught crash', () => {
  process.env.EXPO_PUBLIC_SENTRY_DSN = DSN;
  const error = new Error('boom');
  expect(reportError(error)).toBe(true);
  expect(sentry.captureException).toHaveBeenCalledWith(error);
});
