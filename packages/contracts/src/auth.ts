/** Accounts and signing in (plan section 8). The app validates its forms with these too. */
import { z } from 'zod';

import { storable } from './text';

/** Compared and stored in lowercase, so one address is one account. */
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
/** The upper limit keeps hashing cheap. */
const newPassword = z.string().min(8).max(128);
/** A password being checked, not chosen: the rules for new ones don't apply. */
const password = z.string().min(1).max(128);
const code = z.string().regex(/^\d{6}$/, 'must be 6 digits');
const name = storable(z.string().trim().min(1).max(80));
const deviceName = storable(z.string().trim().max(80)).optional();
const refreshToken = z.string().min(1).max(200);

export const signupRequestSchema = z.object({ email, password: newPassword, name, deviceName });
export const loginRequestSchema = z.object({ email, password, deviceName });
export const verifyEmailRequestSchema = z.object({ code });
/** For refresh and logout. */
export const refreshRequestSchema = z.object({ refreshToken });
export const changePasswordRequestSchema = z.object({
  currentPassword: password,
  newPassword,
  deviceName,
});
export const passwordResetRequestSchema = z.object({ email });
export const passwordResetConfirmSchema = z.object({ email, code, newPassword });
export const deleteAccountRequestSchema = z.object({ password });

export const userSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  /** Sync works only once this is true (F28). */
  emailVerified: z.boolean(),
});

export const tokensSchema = z.object({ accessToken: z.string(), refreshToken: z.string() });
export const sessionSchema = tokensSchema.extend({ user: userSchema });

export type User = z.infer<typeof userSchema>;
export type Tokens = z.infer<typeof tokensSchema>;
export type Session = z.infer<typeof sessionSchema>;
/** What a form sends, before the schema tidies it. */
export type SignupRequest = z.input<typeof signupRequestSchema>;
export type LoginRequest = z.input<typeof loginRequestSchema>;
export type ChangePasswordRequest = z.input<typeof changePasswordRequestSchema>;
export type PasswordResetConfirm = z.input<typeof passwordResetConfirmSchema>;
