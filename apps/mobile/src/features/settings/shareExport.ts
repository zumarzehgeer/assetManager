/** Zips the CSV files and hands the zip to Android's share sheet. */
import type { DateString } from '@asset-manager/core';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { strToU8, zipSync } from 'fflate';

import { getExportRows } from '@/db';

import { exportFiles } from './csv';

export async function shareExport(today: DateString): Promise<void> {
  const files = Object.entries(exportFiles(await getExportRows()));
  const zip = zipSync(Object.fromEntries(files.map(([name, text]) => [name, strToU8(text)])));

  // In the cache, which only this app can read and Android may clear.
  const file = new File(Paths.cache, `asset-manager-export-${today}.zip`);
  file.create({ overwrite: true });
  await file.write(zip);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/zip',
    dialogTitle: 'Export your data',
  });
}
