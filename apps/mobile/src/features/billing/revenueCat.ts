/** The store, through RevenueCat. The one file that touches its SDK. */
import Purchases, {
  PACKAGE_TYPE,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';

import { ENTITLEMENT } from './config';
import { NO_PRO, type ProState } from './pro';
import type { Plan, Store } from './store';

export function proState(info: CustomerInfo): ProState {
  const pro = info.entitlements.active[ENTITLEMENT];
  if (!pro?.isActive) return NO_PRO;
  return {
    active: true,
    expiresAt: pro.expirationDateMillis,
    trial: pro.periodType === 'TRIAL',
    renews: pro.willRenew,
  };
}

/** Days in one unit of a trial's length (a month is taken as 30). */
const DAYS = { DAY: 1, WEEK: 7, MONTH: 30 } as const;

function toPlan(pack: PurchasesPackage): Plan | null {
  if (pack.packageType !== PACKAGE_TYPE.MONTHLY && pack.packageType !== PACKAGE_TYPE.ANNUAL) {
    return null;
  }
  const { introPrice } = pack.product;
  const unit = introPrice ? DAYS[introPrice.periodUnit as keyof typeof DAYS] : undefined;
  return {
    id: pack.identifier,
    period: pack.packageType === PACKAGE_TYPE.MONTHLY ? 'monthly' : 'yearly',
    price: pack.product.priceString,
    trialDays:
      introPrice && introPrice.price === 0 && unit
        ? introPrice.periodNumberOfUnits * introPrice.cycles * unit
        : null,
  };
}

export function createRevenueCatStore(apiKey: string): Store {
  Purchases.configure({ apiKey });
  let packages = new Map<string, PurchasesPackage>();

  const loadPackages = async () => {
    const offerings = await Purchases.getOfferings();
    const list = offerings.current?.availablePackages ?? [];
    packages = new Map(list.map((p) => [p.identifier, p]));
    return list;
  };

  return {
    identify: async (userId, forget = false) => {
      if (userId === null) {
        // Already anonymous is as good as forgotten; `logOut` would fail.
        if (forget && !(await Purchases.isAnonymous())) return proState(await Purchases.logOut());
        return proState(await Purchases.getCustomerInfo());
      }
      return proState((await Purchases.logIn(userId)).customerInfo);
    },
    current: async () => proState(await Purchases.getCustomerInfo()),
    plans: async () => (await loadPackages()).flatMap((pack) => toPlan(pack) ?? []),
    buy: async (planId) => {
      const pack =
        packages.get(planId) ?? (await loadPackages()).find((p) => p.identifier === planId);
      if (!pack) throw new Error('That plan is no longer on sale.');
      try {
        const { customerInfo } = await Purchases.purchasePackage(pack);
        return { done: true, state: proState(customerInfo) };
      } catch (error) {
        const { code } = error as { code?: unknown };
        if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
          return { done: false, pending: false };
        }
        // Not a failure: the store tells `onChange` once the money arrives.
        if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
          return { done: false, pending: true };
        }
        throw error;
      }
    },
    restore: async () => proState(await Purchases.restorePurchases()),
    onChange: (listener) => {
      const handler = (info: CustomerInfo) => listener(proState(info));
      Purchases.addCustomerInfoUpdateListener(handler);
      return () => {
        Purchases.removeCustomerInfoUpdateListener(handler);
      };
    },
  };
}
