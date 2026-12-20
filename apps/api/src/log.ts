/**
 * What may be written to the log. Drizzle's error for a failed query repeats every value sent
 * with it (emails, names, password hashes), so only the database's own account is kept.
 */
import { DrizzleQueryError } from 'drizzle-orm/errors';

export function forLog(error: unknown) {
  if (!(error instanceof DrizzleQueryError)) return { err: error };
  // Not `detail`, which quotes the values too.
  const cause = error.cause as { code?: string; message?: string; constraint?: string } | undefined;
  return {
    database: { code: cause?.code, message: cause?.message, constraint: cause?.constraint },
  };
}
