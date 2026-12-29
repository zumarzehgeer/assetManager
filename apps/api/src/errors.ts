/** Refusals a route means to make; the error handler turns them into answers. */
import type { ApiError } from '@asset-manager/contracts';

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiError['code'],
    message: string,
    /** For "too many tries": seconds until another is allowed. */
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export const sessionExpired = () => new ApiFailure(401, 'session_expired', 'Please sign in again.');
export const accountDeleted = () =>
  new ApiFailure(401, 'account_deleted', 'This account has been deleted.');
export const invalidCode = () =>
  new ApiFailure(400, 'invalid_code', 'That code is wrong or has expired.');
/** At sign-in; which of the two was wrong is never said. */
export const wrongSignIn = () =>
  new ApiFailure(401, 'invalid_credentials', 'Wrong email or password.');
/** When already signed in, so 403: a 401 would sign the person out. */
export const wrongPassword = () => new ApiFailure(403, 'invalid_credentials', 'Wrong password.');
export const emailTaken = () =>
  new ApiFailure(409, 'email_taken', 'That email already has an account.');
export const emailNotVerified = () =>
  new ApiFailure(403, 'email_not_verified', 'Confirm your email to start syncing.');
export const databaseChanged = () =>
  new ApiFailure(409, 'database_changed', 'The server was restored; send everything again.');
export const resyncRequired = () =>
  new ApiFailure(409, 'resync_required', 'This device is too far behind; download everything.');
