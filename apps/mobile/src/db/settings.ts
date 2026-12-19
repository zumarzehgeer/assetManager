/** Choices that belong to this phone only and are never synced. */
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
export const generatedThroughKey = (ruleId: string) => `generated_through:${ruleId}` as const;

export type SettingKey =
  | typeof ONBOARDING_DONE
  | typeof TOUR_DONE
  | typeof LAST_EXPORT
  | typeof THEME
  | ReturnType<typeof generatedThroughKey>;

export async function writeSetting(db: Db, key: SettingKey, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}
