/** Zips the CSV files and hands the zip to Android's share sheet. */
import type { DateString } from '@asset-manager/core';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { strToU8, zipSync } from 'fflate';

import { getExportRows } from '@/db';

import { exportFiles } from './csv';

const PREFIX = 'asset-manager-export-';

/**
 * Removes exports made earlier. Not straight after sharing: whichever app you chose may still be
 * reading the file. So it is done when the app opens, and before the next export.
 */
export function removeOldExports() {
  try {
    for (const item of Paths.cache.list()) {
      if (item instanceof File && item.name.startsWith(PREFIX)) item.delete();
    }
  } catch {
    // Only tidying up; Android clears the cache itself in time.
  }
}

export async function shareExport(today: DateString): Promise<void> {
  const files = Object.entries(exportFiles(await getExportRows()));
  const zip = zipSync(Object.fromEntries(files.map(([name, text]) => [name, strToU8(text)])));

  removeOldExports();
  // In the cache, which only this app can read and Android may clear.
  const file = new File(Paths.cache, `${PREFIX}${today}.zip`);
  file.create({ overwrite: true });
  await file.write(zip);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/zip',
    dialogTitle: 'Export your data',
  });
}
