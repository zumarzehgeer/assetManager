/**
 * Adds to app.json what differs by build (plan F47): a development build has its own
 * application ID, name and icon, so it installs beside the real app and never replaces it.
 */
import type { ConfigContext, ExpoConfig } from 'expo/config';

/** Permanent once the app is on the Play Store. */
const APPLICATION_ID = 'com.zumarzehgeer.assetmanager';

export default ({ config }: ConfigContext): ExpoConfig => {
  // Only a build that says it is the real app gets the real ID, so a local build never can.
  // `eas.json` sets this for build profiles only: set it by hand for other `eas` commands.
  const dev = process.env.APP_VARIANT !== 'production';
  const base = config as ExpoConfig;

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
      // Until sync exists, Android's own backup is the only second copy of your data.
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
