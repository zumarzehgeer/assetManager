import type { SyncTable } from '@asset-manager/contracts';

import * as schema from './schema';

/** Every synced table has the columns sync and writes touch, so they are typed as one of them. */
export const tableFor = (name: SyncTable) => schema[name] as unknown as typeof schema.categories;
