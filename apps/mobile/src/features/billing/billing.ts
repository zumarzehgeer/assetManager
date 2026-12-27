/** What the screens can ask about Pro, and a way to reach it. */
import { createContext, useContext } from 'react';

import { NO_PRO, type ProState } from './pro';
import type { Plan, Purchase } from './store';

export interface Billing {
  /** Whether this build sells Pro. When it doesn't, nothing is locked. */
  available: boolean;
  /** Whether the Pro features are open. */
  pro: boolean;
  /** Whether there is a subscription, which Play keeps charging until it is cancelled. */
  subscribed: boolean;
  state: ProState;
  /** False until the saved answer has been read. */
  ready: boolean;
  plans: () => Promise<Plan[]>;
  buy: (planId: string) => Promise<Purchase>;
  restore: () => Promise<ProState>;
  /**
   * Tells the store whose purchases these are; `null` once signed out. `forget` when the
   * account was deleted, so the store lets go of it as well.
   */
  identify: (userId: string | null, forget?: boolean) => void;
}

const NOT_SOLD = 'This build does not sell Pro.';

/** For a build without billing: every way of buying says so. */
export const refuse = async (): Promise<never> => {
  throw new Error(NOT_SOLD);
};

export const OFF: Billing = {
  available: false,
  pro: true,
  subscribed: false,
  state: NO_PRO,
  ready: true,
  plans: refuse,
  buy: refuse,
  restore: refuse,
  identify: () => undefined,
};

export const BillingContext = createContext<Billing>(OFF);

export const useBilling = () => useContext(BillingContext);

/** Whether the Pro features are open. */
export const usePro = () => useBilling().pro;
