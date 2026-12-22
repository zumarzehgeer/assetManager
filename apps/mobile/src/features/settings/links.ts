/**
 * Where the privacy policy lives and who to write to. Both come from the build profile
 * (EAS environment variables) once the domain exists; until then the rows stay hidden.
 */
export const aboutLinks = {
  privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL || undefined,
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL || undefined,
};
