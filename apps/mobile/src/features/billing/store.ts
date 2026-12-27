/** What the app needs from the place that sells Pro; RevenueCat is one way to provide it. */
import type { ProState } from './pro';

export interface Plan {
  id: string;
  period: 'monthly' | 'yearly';
  /** As the store prices it, such as "₹100.00". */
  price: string;
  /** Days of free use before the first charge, if this plan starts with a trial. */
  trialDays: number | null;
}

/** `pending`: paid by a slow method, such as some UPI apps, and not through yet. */
export type Purchase = { done: true; state: ProState } | { done: false; pending: boolean };

export interface Store {
  /**
   * Switches to this account's purchases. With `null` the last account's stay, as Pro belongs
   * to the Google Play account and not to the sign-in (D13); `forget` drops those too.
   */
  identify: (userId: string | null, forget?: boolean) => Promise<ProState>;
  current: () => Promise<ProState>;
  plans: () => Promise<Plan[]>;
  /** `done: false` when the person backed out, or the payment is still pending. */
  buy: (planId: string) => Promise<Purchase>;
  restore: () => Promise<ProState>;
  /** Called when the store learns of a change; returns a way to stop. */
  onChange: (listener: (state: ProState) => void) => () => void;
}
