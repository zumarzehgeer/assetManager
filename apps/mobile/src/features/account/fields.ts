/** Checks a form with the same rules the server uses, and says which field is wrong. */
import type { z } from 'zod';

/** Shown beside a new password, and when it is wrong. */
export const PASSWORD_HINT = 'At least 8 characters';
export const PASSWORD_RULE = 'Use 8 to 128 characters.';

const FIELD_TEXT = {
  email: 'Enter a valid email address.',
  password: 'Enter your password.',
  currentPassword: 'Enter your current password.',
  newPassword: PASSWORD_RULE,
  name: 'Enter your name.',
  code: 'Enter the 6-digit code.',
} as const;

type Field = keyof typeof FIELD_TEXT;

/** For each wrong field, what to tell the person; null if all are fine. */
export function formErrors(
  schema: z.ZodType,
  values: unknown,
  /** For a field that needs other words on this form, such as a password being chosen. */
  words: Partial<Record<Field, string>> = {},
): Partial<Record<Field, string>> | null {
  const result = schema.safeParse(values);
  if (result.success) return null;
  const errors: Partial<Record<Field, string>> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? '') as Field;
    errors[field] ??= words[field] ?? FIELD_TEXT[field] ?? 'Check this field and try again.';
  }
  return errors;
}
