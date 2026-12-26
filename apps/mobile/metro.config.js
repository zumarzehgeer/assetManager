// Sentry's version of Expo's config also stamps each bundle with an ID, which is how a crash is
// matched to the source maps uploaded for it.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const config = getSentryExpoConfig(__dirname);
// The database migrations are .sql files.
config.resolver.sourceExts.push('sql');

module.exports = config;
