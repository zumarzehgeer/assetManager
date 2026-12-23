/**
 * Whether this build sells Pro. The key is RevenueCat's public key for Google Play (it is
 * meant to ship inside the app), set per build profile in EAS. A build without it has no
 * billing, and nothing in it is locked.
 */
const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_KEY ?? '';

export const billingSettings = {
  enabled: API_KEY !== '',
  apiKey: API_KEY,
};

/** The RevenueCat entitlement that Pro turns on. */
export const ENTITLEMENT = 'pro';
