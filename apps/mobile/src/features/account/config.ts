/**
 * Whether this build talks to the server. Both come from the build profile (eas.json and
 * EAS environment variables); a build without them is the same offline-only app as before.
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

export const syncSettings = {
  enabled: process.env.EXPO_PUBLIC_SYNC === 'on' && API_URL !== '',
  /** Such as "https://api.example.com/v1". */
  apiUrl: API_URL,
};
