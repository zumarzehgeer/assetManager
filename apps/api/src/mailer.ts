/** Sends the emails that carry codes, through Resend once a domain is set up. */
import { CODE_LIFETIME_MS } from './auth/codes';
import type { Config } from './config';

export interface Email {
  to: string;
  subject: string;
  text: string;
}

export type SendEmail = (email: Email) => Promise<void>;

export function createMailer(config: Config, log: (line: string) => void): SendEmail {
  const { RESEND_API_KEY: key, EMAIL_FROM: from } = config;
  // Local work only: production refuses to start without a key.
  if (!key || !from) {
    return async ({ to, subject, text }) => log(`Email to ${to}: ${subject}\n${text}`);
  }
  return async (email) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, ...email }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Resend answered ${response.status}`);
  };
}

const codeEmail = (to: string, subject: string, code: string, why: string): Email => ({
  to,
  subject,
  text: `${code}\n\n${why} The code works for ${CODE_LIFETIME_MS / 60_000} minutes.\n\nIf you didn't ask for it, ignore this email.`,
});

export const verifyEmail = (to: string, code: string) =>
  codeEmail(to, 'Your Asset Manager code', code, 'Enter this code to confirm your email.');

export const resetEmail = (to: string, code: string) =>
  codeEmail(to, 'Reset your Asset Manager password', code, 'Enter this code to set a new one.');
