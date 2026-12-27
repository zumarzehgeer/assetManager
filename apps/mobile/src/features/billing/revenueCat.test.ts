import Purchases, { PURCHASES_ERROR_CODE } from 'react-native-purchases';

import { createRevenueCatStore, proState } from './revenueCat';

const mocked = jest.mocked(Purchases);

const info = (pro: object | undefined) =>
  ({ entitlements: { active: pro ? { pro } : {} } }) as never;
const entitlement = {
  isActive: true,
  expirationDateMillis: 9_000,
  periodType: 'TRIAL',
  willRenew: false,
};

describe('proState', () => {
  it('reads the pro entitlement', () => {
    expect(proState(info(entitlement))).toEqual({
      active: true,
      expiresAt: 9_000,
      trial: true,
      renews: false,
    });
  });
  it('is off without it', () => {
    expect(proState(info(undefined)).active).toBe(false);
  });
});

describe('the store', () => {
  const pack = (identifier: string, packageType: string, introPrice: object | null = null) => ({
    identifier,
    packageType,
    product: { priceString: '₹100.00', introPrice },
  });
  const make = () => createRevenueCatStore('goog_key');

  beforeEach(() => jest.clearAllMocks());

  it('names the plans and finds the free trial', async () => {
    mocked.getOfferings.mockResolvedValue({
      current: {
        availablePackages: [
          pack('m', 'MONTHLY', { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 }),
          pack('y', 'ANNUAL'),
        ],
      },
    } as never);
    expect(await make().plans()).toEqual([
      { id: 'm', period: 'monthly', price: '₹100.00', trialDays: 7 },
      { id: 'y', period: 'yearly', price: '₹100.00', trialDays: null },
    ]);
  });

  it('does not count a paid introductory price as a trial', async () => {
    mocked.getOfferings.mockResolvedValue({
      current: {
        availablePackages: [
          pack('m', 'MONTHLY', { price: 10, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 }),
        ],
      },
    } as never);
    expect((await make().plans())[0]?.trialDays).toBeNull();
  });

  it('says the person backed out, but passes on other failures', async () => {
    mocked.getOfferings.mockResolvedValue({
      current: { availablePackages: [pack('m', 'MONTHLY')] },
    } as never);
    const store = make();
    mocked.purchasePackage.mockRejectedValueOnce({
      code: PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR,
    });
    expect(await store.buy('m')).toEqual({ done: false, pending: false });
    mocked.purchasePackage.mockRejectedValueOnce({
      code: PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR,
    });
    expect(await store.buy('m')).toEqual({ done: false, pending: true });
    mocked.purchasePackage.mockRejectedValueOnce({ code: '2' });
    await expect(store.buy('m')).rejects.toEqual({ code: '2' });
  });

  it('reports a plan that is no longer on sale', async () => {
    mocked.getOfferings.mockResolvedValue({ current: null } as never);
    await expect(make().buy('gone')).rejects.toThrow('no longer on sale');
  });

  it('signs in as the account, and keeps its purchases when signed out', async () => {
    mocked.logIn.mockResolvedValue({ customerInfo: info(entitlement) } as never);
    expect((await make().identify('u1')).active).toBe(true);
    expect(mocked.logIn).toHaveBeenCalledWith('u1');
    mocked.getCustomerInfo.mockResolvedValue(info(entitlement));
    expect((await make().identify(null)).active).toBe(true);
    expect(mocked.logOut).not.toHaveBeenCalled();
  });

  it('lets go of a deleted account', async () => {
    mocked.logOut.mockResolvedValue(info(undefined));
    expect((await make().identify(null, true)).active).toBe(false);
    expect(mocked.logOut).toHaveBeenCalledTimes(1);
    // Nothing to let go of: logging out an anonymous customer is an error.
    mocked.isAnonymous.mockResolvedValueOnce(true);
    mocked.getCustomerInfo.mockResolvedValue(info(undefined));
    await make().identify(null, true);
    expect(mocked.logOut).toHaveBeenCalledTimes(1);
  });

  it('stops listening when told to', () => {
    const stop = make().onChange(() => {});
    stop();
    expect(mocked.removeCustomerInfoUpdateListener).toHaveBeenCalledTimes(1);
  });
});

describe('plans that are not monthly or yearly', () => {
  it('are left out', async () => {
    mocked.getOfferings.mockResolvedValue({
      current: {
        availablePackages: [
          {
            identifier: 'w',
            packageType: 'WEEKLY',
            product: { priceString: '₹30', introPrice: null },
          },
          {
            identifier: 'y',
            packageType: 'ANNUAL',
            product: { priceString: '₹799', introPrice: null },
          },
        ],
      },
    } as never);
    const plans = await createRevenueCatStore('goog_key').plans();
    expect(plans.map((p) => p.id)).toEqual(['y']);
  });

  it('count a trial given in months', async () => {
    mocked.getOfferings.mockResolvedValue({
      current: {
        availablePackages: [
          {
            identifier: 'm',
            packageType: 'MONTHLY',
            product: {
              priceString: '₹100',
              introPrice: { price: 0, periodUnit: 'MONTH', periodNumberOfUnits: 1, cycles: 1 },
            },
          },
        ],
      },
    } as never);
    expect((await createRevenueCatStore('goog_key').plans())[0]?.trialDays).toBe(30);
  });
});
