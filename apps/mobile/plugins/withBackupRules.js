/**
 * Android Auto Backup: everything the app keeps, so your data has a second copy, except secure
 * storage, which can't be read on another phone anyway (plan section 8). expo-secure-store's
 * own rules list only shared preferences, and that would leave the database out.
 *
 * Downloaded app updates are left out too. They can be downloaded again, and Android stops
 * backing an app up once it has more than 25 MB.
 */
const fs = require('node:fs');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const EXCLUDED = [
  '<exclude domain="sharedpref" path="SecureStore"/>',
  // expo-updates: the files, and its list of them, which is no use without them.
  '<exclude domain="file" path=".expo-internal/"/>',
  '<exclude domain="database" path="updates.db"/>',
  '<exclude domain="database" path="updates.db-shm"/>',
  '<exclude domain="database" path="updates.db-wal"/>',
];
const exclude = (indent) => EXCLUDED.join(`\n${indent}`);
const HEADER = '<?xml version="1.0" encoding="utf-8"?>\n';

const FILES = {
  // Android 11 and lower.
  'backup_rules.xml': `${HEADER}<full-backup-content>
  ${exclude('  ')}
</full-backup-content>
`,
  // Android 12 and higher.
  'data_extraction_rules.xml': `${HEADER}<data-extraction-rules>
  <cloud-backup>
    ${exclude('    ')}
  </cloud-backup>
  <device-transfer>
    ${exclude('    ')}
  </device-transfer>
</data-extraction-rules>
`,
};

function withBackupRules(config) {
  const withRules = withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    application.$['android:fullBackupContent'] = '@xml/backup_rules';
    application.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
    return mod;
  });

  return withDangerousMod(withRules, [
    'android',
    (mod) => {
      const folder = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(folder, { recursive: true });
      for (const [name, xml] of Object.entries(FILES))
        fs.writeFileSync(path.join(folder, name), xml);
      return mod;
    },
  ]);
}

module.exports = withBackupRules;
module.exports.FILES = FILES;
