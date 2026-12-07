import { SYNC_TABLES } from '@asset-manager/contracts';
import { getTableColumns } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { getTableConfig } from 'drizzle-orm/sqlite-core';

import * as schema from './schema';
import { seedCategories } from './seed';
import { migrations, openEmptyDb, openTestDb, type RawDb } from './testing/testDb';

const TABLES = [...SYNC_TABLES, 'settings'] as const;

function rows(raw: RawDb, sql: string): unknown[][] {
  const statement = raw.prepare(sql);
  statement.setReturnArrays(true);
  return statement.all() as unknown[][];
}

/** One case for each point in history a phone could be upgrading from. */
const upgradePoints = migrations.journal.entries.map((_, i) => i + 1);

describe('migrations', () => {
  // These catch the usual forgotten `npm run db:generate`: a new or changed column or index.
  it.each(TABLES)('build %s with the columns the schema expects', async (key) => {
    const { raw } = await openTestDb();
    const { name } = getTableConfig(schema[key]);
    const actual = rows(
      raw,
      `select name, lower(type), "notnull" from pragma_table_info('${name}')`,
    );
    const expected = Object.values(getTableColumns(schema[key])).map((c) => [
      c.name,
      c.getSQLType(),
      c.notNull ? 1 : 0,
    ]);
    expect(actual.sort()).toEqual(expected.sort());
  });

  it.each(TABLES)('build the indexes of %s', async (key) => {
    const { raw } = await openTestDb();
    const { name, indexes } = getTableConfig(schema[key]);
    const actual = rows(
      raw,
      `select name from sqlite_master where type = 'index' and tbl_name = '${name}' and sql is not null`,
    ).map(([index]) => index);
    expect(actual.sort()).toEqual(indexes.map((i) => i.config.name).sort());
  });

  it.each(upgradePoints)('keep your data when upgrading from migration %i', async (applied) => {
    const { db, raw } = openEmptyDb();
    const entries = migrations.journal.entries.slice(0, applied);
    await migrate(db, { ...migrations, journal: { ...migrations.journal, entries } });
    await seedCategories(db);
    rows(raw, `insert into settings (key, value) values ('theme', 'dark')`);
    rows(
      raw,
      `insert into entries (id, created_at, updated_at, kind, amount_paise, date, status)
       values ('mine', 'then', 'then', 'expense', 100, '2026-12-01', 'confirmed')`,
    );

    await migrate(db, migrations);

    // Checked before anything is seeded again, which would hide a lost category.
    expect(rows(raw, 'select value from settings')).toEqual([['dark']]);
    expect(rows(raw, 'select id, amount_paise from entries')).toEqual([['mine', 100]]);
    expect(rows(raw, 'select count(*) from categories')).toEqual([[17]]);
  });
});
