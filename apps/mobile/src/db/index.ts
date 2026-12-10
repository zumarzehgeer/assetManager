/** The phone's database: live reads for screens, and checked writes for user actions. */
export { getWrites, setSetting } from './client';
export * from './hooks';
export { OTHER_EXPENSE_CATEGORY_ID } from './seed';
export { ONBOARDING_DONE, type SettingKey } from './settings';
export { useDatabaseSetup } from './useDatabaseSetup';
export type { NewValues, SyncRecord } from './writes';
