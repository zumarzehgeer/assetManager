/** Messages between the phone and the API (plan section 7). */
import { z } from 'zod';

import {
  assetSchema,
  cashSnapshotSchema,
  categorySchema,
  entrySchema,
  liabilitySchema,
  recurringRuleSchema,
} from './entities';

/** In dependency order: parents are pushed before the rows that point at them. */
export const SYNC_TABLES = [
  'categories',
  'assets',
  'liabilities',
  'recurringRules',
  'entries',
  'cashSnapshots',
] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];

export const syncSchemas = {
  categories: categorySchema,
  assets: assetSchema,
  liabilities: liabilitySchema,
  recurringRules: recurringRuleSchema,
  entries: entrySchema,
  cashSnapshots: cashSnapshotSchema,
} satisfies Record<SyncTable, z.ZodType>;

export const SYNC_BATCH_SIZE = 500;

/**
 * Rows are deliberately unchecked here. Each is validated on its own with `syncSchemas`,
 * so one bad row is reported as `invalid` instead of failing the whole batch (F41).
 */
const rowEnvelope = z.object({ table: z.enum(SYNC_TABLES), row: z.unknown() });

/**
 * Which database the server is using. A database restored from a backup has a new one, and so
 * may lack rows that phones have already sent. A phone names the one it last synced with, and
 * is refused with `database_changed` if that is no longer the one in use.
 */
const databaseId = z.uuid();

export const pushRequestSchema = z.object({
  /** Left out by a phone that hasn't synced yet. */
  database: databaseId.optional(),
  rows: z.array(rowEnvelope).max(SYNC_BATCH_SIZE),
});

export const pushResponseSchema = z.object({
  database: databaseId,
  results: z.array(
    z.object({
      table: z.enum(SYNC_TABLES),
      id: z.string(),
      /**
       * `rejected`: the server's copy is newer. `invalid`: the row itself is refused, so don't
       * send it again until it is edited. `missing_parent`: it points at a row the server
       * doesn't have, so keep it and send it again.
       */
      status: z.enum(['accepted', 'rejected', 'invalid', 'missing_parent']),
    }),
  ),
});

export const pullQuerySchema = z.object({
  since: z.coerce.number().int().nonnegative(),
  /**
   * Set on every page of a pull that started from 0, such as after `resync_required`, so that
   * paging past old purges isn't refused again.
   */
  full: z.stringbool().optional(),
  /** Left out by a phone that hasn't synced yet. */
  database: databaseId.optional(),
});

export const pullResponseSchema = z.object({
  database: databaseId,
  rows: z.array(rowEnvelope).max(SYNC_BATCH_SIZE),
  /** Pass as `since` next time. */
  cursor: z.int().nonnegative(),
  hasMore: z.boolean(),
});

export const API_ERROR_CODES = [
  /** Sign in again; local data stays (F46). */
  'session_expired',
  /** Sign out and ask whether to keep or wipe local data (F34). */
  'account_deleted',
  /** The cursor is older than the oldest purged delete (F22). */
  'resync_required',
  /** The server's database was restored: send everything again, then download everything. */
  'database_changed',
  /** Confirm the email before syncing (F28). */
  'email_not_verified',
  /** Wrong email or password; which one is never said. */
  'invalid_credentials',
  'email_taken',
  /** An emailed code that is wrong, used, too old, or guessed too often. */
  'invalid_code',
  /** Too many tries; wait and try again. */
  'rate_limited',
  /** The request didn't fit what the route takes, or couldn't be read. */
  'invalid_request',
  'not_found',
  /** Ours to fix; details are only in the server's log. */
  'server_error',
] as const;

export const apiErrorSchema = z.object({
  code: z.enum(API_ERROR_CODES),
  message: z.string(),
});

/** `GET /v1/config` (F18). */
export const configResponseSchema = z.object({
  minAppVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
});

/** `GET /v1/health`: whether the server can reach its database. */
export const healthSchema = z.object({ status: z.enum(['ok', 'unavailable']) });

export type Health = z.infer<typeof healthSchema>;
export type PushRequest = z.infer<typeof pushRequestSchema>;
export type PushResponse = z.infer<typeof pushResponseSchema>;
export type PullResponse = z.infer<typeof pullResponseSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
export type ConfigResponse = z.infer<typeof configResponseSchema>;
