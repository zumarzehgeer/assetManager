/** Choices that belong to this phone only and are never synced. */
import { settings } from './schema';
import type { Db } from './types';

/** Set once onboarding has been finished or skipped. */
export const ONBOARDING_DONE = 'onboarding_done';

export type SettingKey = typeof ONBOARDING_DONE;

export async function writeSetting(db: Db, key: SettingKey, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}
