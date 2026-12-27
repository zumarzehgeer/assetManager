/**
 * Adds to app.json what differs by build (plan F47): a development build has its own
 * application ID, name and icon, so it installs beside the real app and never replaces it.
 */
import type { ConfigContext, ExpoConfig } from 'expo/config';

/** Permanent once the app is on the Play Store. */
const APPLICATION_ID = 'com.zumarzehgeer.assetmanager';

export default ({ config }: ConfigContext): ExpoConfig => {
  // Without the key a build sells nothing and unlocks everything, which is right for a preview
  // APK and wrong for the Play build. `EAS_BUILD_PROFILE` is set only on EAS's own servers.
  if (process.env.EAS_BUILD_PROFILE === 'production' && !process.env.EXPO_PUBLIC_REVENUECAT_KEY) {
    throw new Error(
      'Set EXPO_PUBLIC_REVENUECAT_KEY as an EAS environment variable: a production build without it would unlock Pro for everyone.',
    );
  }

  // The Play build has accounts, and without an address it would quietly ship with none.
  if (
    process.env.EAS_BUILD_PROFILE === 'production' &&
    process.env.EXPO_PUBLIC_SYNC === 'on' &&
    !process.env.EXPO_PUBLIC_API_URL
  ) {
    throw new Error(
      'Set EXPO_PUBLIC_API_URL as an EAS environment variable (ending in /v1): a production build without it would have no accounts or sync.',
    );
  }

  // Only a build that says it is the real app gets the real ID, so a local build never can.
  // `eas.json` sets this for build profiles only: set it by hand for other `eas` commands.
  const dev = process.env.APP_VARIANT !== 'production';
  const base = config as ExpoConfig;

  // A crash in a production build with no reporting would go unseen; this only warns, because
  // Sentry is not what makes the app work.
  if (process.env.EAS_BUILD_PROFILE === 'production' && !process.env.EXPO_PUBLIC_SENTRY_DSN) {
    console.warn('EXPO_PUBLIC_SENTRY_DSN is not set: this build will not report crashes.');
  }
  if (process.env.EAS_BUILD_PROFILE === 'production' && !process.env.SENTRY_AUTH_TOKEN) {
    console.warn('SENTRY_AUTH_TOKEN is not set: source maps will not upload.');
  }

  return {
    ...base,
    name: dev ? `${base.name} DEV` : base.name,
    scheme: dev ? 'assetmanagerdev' : base.scheme,
    icon: dev ? './assets/icon-dev.png' : base.icon,
    // An over-the-air update only reaches builds with the same native code (F37).
    runtimeVersion: { policy: 'fingerprint' },
    android: {
      ...base.android,
      package: dev ? `${APPLICATION_ID}.dev` : APPLICATION_ID,
      // Without an account, Android's own backup is the only second copy of your data.
      allowBackup: true,
      // Only needed to notice screenshots, which the app doesn't do; Play restricts them.
      blockedPermissions: [
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_IMAGES',
      ],
      adaptiveIcon: dev
        ? {
            ...base.android?.adaptiveIcon,
            foregroundImage: './assets/android-icon-foreground-dev.png',
          }
        : base.android?.adaptiveIcon,
    },
  };
};
