/** The phone's database. This is the only file that touches expo-sqlite. */
import type { DateString } from '@asset-manager/core';
import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { getRandomBytes } from 'expo-crypto';
import { openDatabaseSync } from 'expo-sqlite';

import { readExportRows } from './exportRows';
import { generateDueEntries } from './generate';
import { uuidv7 } from './ids';
import { writeSetting, type SettingKey } from './settings';
import { createWrites } from './writes';

const DATABASE_NAME = 'asset-manager.db';

let database: ExpoSQLiteDatabase | undefined;

/** Opened on first use, so a failure surfaces inside the error boundary. */
export function getDb(): ExpoSQLiteDatabase {
  // The change listener is what lets `useLiveQuery` refresh screens after a write.
  database ??= drizzle(openDatabaseSync(DATABASE_NAME, { enableChangeListener: true }));
  return database;
}

export function getWrites() {
  return createWrites(getDb(), {
    now: () => new Date(),
    newId: () => uuidv7(Date.now(), getRandomBytes(10)),
  });
}

export const setSetting = (key: SettingKey, value: string) => writeSetting(getDb(), key, value);

export const generateRecurringEntries = (today: DateString) =>
  generateDueEntries(getDb(), { today, now: new Date() });

export const getExportRows = () => readExportRows(getDb());
