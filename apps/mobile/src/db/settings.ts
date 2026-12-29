/** Choices that belong to this phone only and are never synced. */
import { eq } from 'drizzle-orm';

import { settings } from './schema';
import type { Db } from './types';

/** Set once onboarding has been finished or skipped. */
export const ONBOARDING_DONE = 'onboarding_done';

/** "yes" once the first look around has been seen or skipped. */
export const TOUR_DONE = 'tour_done';

/** The day the last CSV export was made. */
export const LAST_EXPORT = 'last_export';

/** "system", "light" or "dark". */
export const THEME = 'theme';

/** The last date this phone created entries up to, for one repeating rule (F45). */
export const GENERATED_THROUGH_PREFIX = 'generated_through:';
export const generatedThroughKey = (ruleId: string) =>
  `${GENERATED_THROUGH_PREFIX}${ruleId}` as const;

/** The account this phone's synced rows belong to. */
export const SYNC_ACCOUNT = 'sync_account';
/** The server version this phone has pulled up to. */
export const SYNC_CURSOR = 'sync_cursor';
/** Which server database this phone last synced with: a restored one has a new ID. */
export const SYNC_DATABASE = 'sync_database';
/** Present while a download from the start is under way. */
export const SYNC_FULL = 'sync_full';
/** Rows the server wouldn't take, and why. */
export const SYNC_STUCK = 'sync_stuck';
/** Present after signing out and keeping the data, until the next sign-in. */
export const SYNC_DETACHED = 'sync_detached';
/** Present while synced rows are being dropped to download them afresh. */
export const SYNC_RESYNC = 'sync_resync';
/** When this phone last finished a sync, as a timestamp. */
export const LAST_SYNCED = 'last_synced';
/** Goes up each time everything is wiped, so an edit that was under way can tell. */
export const SYNC_WIPES = 'sync_wipes';

/** What the store last said about Pro, with whose it is and when it ends (never synced). */
export const PRO_CACHE = 'pro_cache';

export type SettingKey =
  | typeof SYNC_ACCOUNT
  | typeof SYNC_CURSOR
  | typeof SYNC_DATABASE
  | typeof SYNC_FULL
  | typeof SYNC_STUCK
  | typeof SYNC_DETACHED
  | typeof SYNC_RESYNC
  | typeof SYNC_WIPES
  | typeof LAST_SYNCED
  | typeof ONBOARDING_DONE
  | typeof TOUR_DONE
  | typeof LAST_EXPORT
  | typeof THEME
  | typeof PRO_CACHE
  | ReturnType<typeof generatedThroughKey>;

export async function writeSetting(db: Db, key: SettingKey, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function readSetting(db: Db, key: SettingKey): Promise<string | undefined> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return row?.value;
}

export async function removeSetting(db: Db, key: SettingKey): Promise<void> {
  await db.delete(settings).where(eq(settings.key, key));
}
