import { describe, expect, it } from 'vitest';

import {
  assetSchema,
  cashSnapshotSchema,
  categorySchema,
  entrySchema,
  liabilitySchema,
  recurringRuleSchema,
} from './entities';
import {
  configResponseSchema,
  pullQuerySchema,
  pushRequestSchema,
  SYNC_BATCH_SIZE,
  SYNC_TABLES,
  syncSchemas,
} from './sync';

describe('sync messages', () => {
  it('pushes parents before the rows that point at them', () => {
    expect(SYNC_TABLES).toEqual([
      'categories',
      'assets',
      'liabilities',
      'recurringRules',
      'entries',
      'cashSnapshots',
    ]);
  });

  it('uses the matching schema for each table', () => {
    expect(syncSchemas).toEqual({
      categories: categorySchema,
      assets: assetSchema,
      liabilities: liabilitySchema,
      recurringRules: recurringRuleSchema,
      entries: entrySchema,
      cashSnapshots: cashSnapshotSchema,
    });
  });

  it('lets a batch through with a bad row in it, to be judged on its own (F41)', () => {
    const batch = { rows: [{ table: 'entries', row: { nonsense: true } }] };
    expect(pushRequestSchema.safeParse(batch).success).toBe(true);
    expect(syncSchemas.entries.safeParse(batch.rows[0]?.row).success).toBe(false);
  });

  it('limits the batch size and rejects unknown tables', () => {
    const row = { table: 'entries', row: {} };
    const tooMany = { rows: Array.from({ length: SYNC_BATCH_SIZE + 1 }, () => row) };
    expect(pushRequestSchema.safeParse(tooMany).success).toBe(false);
    expect(pushRequestSchema.safeParse({ rows: [{ table: 'users', row: {} }] }).success).toBe(
      false,
    );
  });

  it('reads the cursor from a query string', () => {
    expect(pullQuerySchema.parse({ since: '42' })).toEqual({ since: 42 });
    expect(pullQuerySchema.safeParse({ since: '-1' }).success).toBe(false);
  });

  it('expects a three-part minimum app version', () => {
    expect(configResponseSchema.safeParse({ minAppVersion: '1.2.0' }).success).toBe(true);
    expect(configResponseSchema.safeParse({ minAppVersion: '1.2' }).success).toBe(false);
  });
});
