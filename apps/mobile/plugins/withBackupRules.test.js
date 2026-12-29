/* global it, expect */
const appJson = require('../app.json');
const { FILES } = require('./withBackupRules');

it('is used instead of the secure store rules', () => {
  expect(appJson.expo.plugins).toContainEqual([
    'expo-secure-store',
    { configureAndroidBackup: false },
  ]);
  expect(appJson.expo.plugins).toContain('./plugins/withBackupRules');
});

// One "include" and Android backs up nothing else, so the database would be left behind.
it('backs up everything except secure storage and downloaded updates', () => {
  for (const xml of Object.values(FILES)) {
    expect(xml).not.toContain('<include');
    expect(xml).toContain('<exclude domain="sharedpref" path="SecureStore"/>');
    expect(xml).toContain('<exclude domain="file" path=".expo-internal/"/>');
    expect(xml).toContain('<exclude domain="database" path="updates.db"/>');
  }
});
