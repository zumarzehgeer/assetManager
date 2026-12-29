/** What to tell the person when the server or the network said no. */
import { ApiRequestError } from '@/lib';

import { PhoneNotWipedError } from './account';

/** Also shown in Settings, beside the button that confirms it. */
export const CONFIRM_EMAIL = 'Confirm your email to start syncing.';
/** Said in the prompt, in Settings, and when signed out after a restart. */
export const SIGN_IN_RAN_OUT =
  'Your sign-in has run out. Your data on this phone is safe. Sign in again to carry on syncing.';
/** The server can't tell a deleted account from one it lost, so neither is claimed. */
export const ACCOUNT_GONE =
  'This account is no longer on our server. It may have been deleted from another device.';
const FALLBACK = "That didn't work. Try again.";

const MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  offline: "Can't reach the server. Check your connection and try again.",
  invalid_credentials: 'That email and password do not match.',
  email_taken: 'There is already an account with that email. Try signing in.',
  invalid_code: 'That code is wrong or has expired. Ask for a new one.',
  rate_limited: 'Too many tries. Wait a few minutes and try again.',
  server_error: 'The server had a problem. Try again in a little while.',
  email_not_verified: CONFIRM_EMAIL,
  invalid_request: 'Check what you typed and try again.',
  session_expired: SIGN_IN_RAN_OUT,
  account_deleted: ACCOUNT_GONE,
};

/** Wording a form needs to change for itself, by what the server said. */
export type Words = Partial<Record<ApiRequestError['code'], string>>;

export function messageFor(error: unknown, words: Words = {}): string {
  if (error instanceof PhoneNotWipedError) return error.message;
  if (error instanceof ApiRequestError) {
    return words[error.code] ?? MESSAGES[error.code] ?? FALLBACK;
  }
  return FALLBACK;
}
