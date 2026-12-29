/**
 * What a release needs from its environment. A build and an over-the-air update get it in
 * different ways: a build from its profile in eas.json and from EAS, but `eas update` never
 * reads the profiles. Both are held to the same rules here, so an update can't quietly undo
 * what the build it lands on was given.
 */

/** Throws if the app Play sells would go out without a setting it can't do without. */
function requireReleaseSettings(what, env = process.env) {
  // Without the key an app sells nothing and unlocks everything, which is right for a preview
  // APK and wrong for the Play build.
  if (!env.EXPO_PUBLIC_REVENUECAT_KEY) {
    throw new Error(
      `Set EXPO_PUBLIC_REVENUECAT_KEY as an EAS environment variable: a production ${what} without it would unlock Pro for everyone.`,
    );
  }
  // The Play app has accounts, and without an address it would quietly ship with none.
  if (env.EXPO_PUBLIC_SYNC === 'on' && !env.EXPO_PUBLIC_API_URL) {
    throw new Error(
      `Set EXPO_PUBLIC_API_URL as an EAS environment variable (ending in /v1): a production ${what} without it would have no accounts or sync.`,
    );
  }
}

/** The channels an update can go to, each with the build profile whose settings it takes. */
const CHANNELS = ['preview', 'production'];

/** The settings an update needs so that it matches the builds on its channel. */
function updateEnv(easJson, channel) {
  const profile = CHANNELS.includes(channel) ? easJson.build[channel] : undefined;
  if (!profile || profile.channel !== channel) {
    throw new Error(`Choose a channel: ${CHANNELS.join(' or ')}.`);
  }
  return { ...profile.env, UPDATE_CHANNEL: channel };
}

module.exports = { CHANNELS, requireReleaseSettings, updateEnv };
