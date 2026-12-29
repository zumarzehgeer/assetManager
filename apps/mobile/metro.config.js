// Sentry's version of Expo's config also stamps each bundle with an ID, which is how a crash is
// matched to the source maps uploaded for it.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const { requireReleaseSettings } = require('./release/settings');

// Checked here and not in app.config.ts, which `eas update` also reads before it has fetched the
// variables from EAS. A failure stops the update before anything is uploaded.
if (process.env.UPDATE_CHANNEL === 'production') requireReleaseSettings('update');

const config = getSentryExpoConfig(__dirname);
// The database migrations are .sql files.
config.resolver.sourceExts.push('sql');

module.exports = config;
