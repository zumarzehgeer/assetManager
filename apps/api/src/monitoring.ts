/**
 * Crash reports from the server, through Sentry. Off unless `SENTRY_DSN` is set. A report keeps
 * the kind of error and where it happened, and drops whoever the request was about (see
 * `scrubReport`): addresses, emails, tokens and bodies never go.
 */
import { scrubReport } from '@asset-manager/contracts';
import * as Sentry from '@sentry/node';
import { DrizzleQueryError } from 'drizzle-orm/errors';

import type { Config } from './config';

/** Called with anything the server could not handle itself. */
export type ReportError = (error: unknown) => void;

export interface Monitoring {
  report: ReportError;
  /** Sends what is still waiting; called before the process exits, or the last report is lost. */
  flush: () => Promise<void>;
}

export function startMonitoring(config: Config): Monitoring {
  if (!config.SENTRY_DSN) return { report: () => undefined, flush: async () => undefined };
  Sentry.init({
    dsn: config.SENTRY_DSN,
    environment: config.NODE_ENV,
    // This version collects headers, cookies, query strings and bodies unless told not to: all
    // of them hold emails, passwords or tokens here.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
    tracesSampleRate: 0,
    // Outgoing calls and log lines could quote a person's email or a token.
    beforeBreadcrumb: () => null,
    beforeSend: (event) => scrubReport(event),
  });
  return {
    report: (error) => void Sentry.captureException(safe(error)),
    flush: async () => void (await Sentry.flush(2000)),
  };
}

/**
 * Drizzle's error for a failed query repeats every value sent with it, so only the database's
 * own account of what went wrong is passed on (the same rule as `forLog`).
 */
function safe(error: unknown): unknown {
  if (!(error instanceof DrizzleQueryError)) return error;
  const cause = error.cause as { code?: string; message?: string; constraint?: string } | undefined;
  const clean = new Error(`Database error ${cause?.code ?? ''} ${cause?.constraint ?? ''}`.trim());
  clean.name = 'DatabaseError';
  return clean;
}
