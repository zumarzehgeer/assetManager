/** The phone's database. This is the only file that touches expo-sqlite. */
import type { DateString } from '@asset-manager/core';
import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { getRandomBytes } from 'expo-crypto';
import { addDatabaseChangeListener, openDatabaseSync } from 'expo-sqlite';

import { readExportRows } from './exportRows';
import { generateDueEntries } from './generate';
import { uuidv7 } from './ids';
import { writeSetting, type SettingKey } from './settings';
import { createSyncEngine, stuckCount, unsyncedCount, type SyncApi } from './sync';
import { createWrites } from './writes';

const DATABASE_NAME = 'asset-manager.db';

let database: ExpoSQLiteDatabase | undefined;

/** Opened on first use, so a failure surfaces inside the error boundary. */
export function getDb(): ExpoSQLiteDatabase {
  // The change listener is what lets `useLiveRows` refresh screens after a write.
  database ??= drizzle(openDatabaseSync(DATABASE_NAME, { enableChangeListener: true }));
  return database;
}

/** Told of every row that changes in a table, whoever changes it. Returns how to stop. */
export function onTableChange(name: string, listener: () => void) {
  const subscription = addDatabaseChangeListener(({ tableName }) => {
    if (tableName === name) listener();
  });
  return () => subscription.remove();
}

const changeListeners = new Set<() => void>();
const announceChange = () => changeListeners.forEach((listener) => listener());

/** Told whenever this phone changes synced rows, by you or by itself. Returns how to stop. */
export function onLocalChange(listener: () => void) {
  changeListeners.add(listener);
  return () => void changeListeners.delete(listener);
}

export function getWrites() {
  return createWrites(getDb(), {
    now: () => new Date(),
    newId: () => uuidv7(Date.now(), getRandomBytes(10)),
    afterWrite: announceChange,
  });
}

export const getSyncEngine = (api: SyncApi) => createSyncEngine(getDb(), api);

/** For Settings: rows the server wouldn't take, and rows not sent yet. */
export async function getSyncCounts() {
  const db = getDb();
  return { stuck: await stuckCount(db), unsynced: await unsyncedCount(db) };
}

export const setSetting = (key: SettingKey, value: string) => writeSetting(getDb(), key, value);

export async function generateRecurringEntries(today: DateString) {
  const added = await generateDueEntries(getDb(), { today, now: new Date() });
  if (added) announceChange();
}

export const getExportRows = () => readExportRows(getDb());
