/**
 * Crash reports, through Sentry. Off unless the build has `EXPO_PUBLIC_SENTRY_DSN`, and every
 * report is stripped of who and what it was about before it leaves (see `scrubReport`).
 */
import { scrubReport } from '@asset-manager/contracts';
import * as Sentry from '@sentry/react-native';

/** Read when asked, not once, so a test can change it. */
const dsn = () => process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';

/** Call once, before anything else runs. */
export function startMonitoring() {
  const key = dsn();
  if (key === '') return;
  Sentry.init({
    dsn: key,
    // No IP address, no cookies, no user: the report is about the app, not the person.
    sendDefaultPii: false,
    // Crashes only. No traces, no replays, no screenshots of what is on the screen.
    tracesSampleRate: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    // Taps and logs could quote an entry's name or amount.
    beforeBreadcrumb: () => null,
    beforeSend: (event) => scrubReport(event),
  });
}

/**
 * For a crash that was caught: the screen that failed shows an error screen, and this tells us.
 * Says whether a report was sent, which is false in a build without a DSN.
 */
export function reportError(error: unknown): boolean {
  if (dsn() === '') return false;
  Sentry.captureException(error);
  return true;
}
