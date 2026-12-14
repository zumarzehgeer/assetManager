/** Everything the CSV export needs: every row that hasn't been deleted. */
import {
  allEntriesQuery,
  assetsQuery,
  cashSnapshotsQuery,
  categoriesQuery,
  liabilitiesQuery,
} from './queries';
import type { Db } from './types';

export async function readExportRows(db: Db) {
  return {
    entries: await allEntriesQuery(db),
    assets: await assetsQuery(db),
    liabilities: await liabilitiesQuery(db),
    categories: await categoriesQuery(db),
    cashSnapshots: await cashSnapshotsQuery(db),
  };
}

export type ExportRows = Awaited<ReturnType<typeof readExportRows>>;
