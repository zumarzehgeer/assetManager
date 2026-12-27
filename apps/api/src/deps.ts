/** What the signed-in and sign-in routes are given. */
import type { Limiter } from './auth/limits';
import type { RemoveCustomer } from './billing';
import type { Config } from './config';
import type { Db } from './db/client';
import type { SendEmail } from './mailer';
import type { ReportError } from './monitoring';

export interface AccountDeps {
  db: Db;
  config: Config;
  limiter: Limiter;
  send: SendEmail;
  removeCustomer: RemoveCustomer;
  /** Where something that should not happen goes, besides the log. */
  reportError?: ReportError;
}
