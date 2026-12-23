/** Asks RevenueCat to forget a customer when their account is deleted. */
import type { Config } from './config';

/** Resolves once there is no customer left under this ID, or never was one. */
export type RemoveCustomer = (userId: string) => Promise<void>;

export function createCustomerRemover(config: Config, log: (line: string) => void): RemoveCustomer {
  const key = config.REVENUECAT_SECRET_KEY;
  // Local work only: production refuses to start without a key.
  if (!key) return async () => log('No RevenueCat key is set, so no customer was deleted.');
  return async (userId) => {
    const response = await fetch(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`,
      {
        method: 'DELETE',
        headers: { authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(10_000),
      },
    );
    // 404: they never opened the paywall, so RevenueCat never heard of them.
    if (!response.ok && response.status !== 404) {
      throw new Error(`RevenueCat answered ${response.status}`);
    }
  };
}
