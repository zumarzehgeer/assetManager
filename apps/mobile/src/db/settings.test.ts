import { settingQuery } from './queries';
import { ONBOARDING_DONE, writeSetting } from './settings';
import { openTestDb } from './testing/testDb';

describe('settings', () => {
  it('has nothing until something is set', async () => {
    const { db } = await openTestDb();
    expect(await settingQuery(db, ONBOARDING_DONE)).toEqual([]);
  });

  it('replaces the value when set again', async () => {
    const { db } = await openTestDb();
    await writeSetting(db, ONBOARDING_DONE, 'no');
    await writeSetting(db, ONBOARDING_DONE, 'yes');
    expect(await settingQuery(db, ONBOARDING_DONE)).toEqual([
      { key: ONBOARDING_DONE, value: 'yes' },
    ]);
  });
});
