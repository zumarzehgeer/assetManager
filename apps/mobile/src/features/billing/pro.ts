/** What the app knows about Pro, and how long it can be trusted without asking the store. */

export interface ProState {
  active: boolean;
  /** When it stops, as a timestamp; `null` if it has no end. */
  expiresAt: number | null;
  /** In the free trial. */
  trial: boolean;
  /** Whether it renews by itself. */
  renews: boolean;
}

export const NO_PRO: ProState = { active: false, expiresAt: null, trial: false, renews: false };

/** Plan section 11: what a free account may have. */
export const FREE_ASSET_LIMIT = 2;

/** Whether another asset may be added: every asset counts, inactive ones too. */
export const canAddAsset = (assetCount: number, pro: boolean) =>
  pro || assetCount < FREE_ASSET_LIMIT;

/** "15 January 2027", for when a subscription renews or ends. */
export const dateText = (at: number) =>
  new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

/** Whether Pro is on at this moment: a saved answer stops counting once it has run out. */
export function stillPro(state: ProState, now: number): boolean {
  return state.active && (state.expiresAt === null || state.expiresAt > now);
}

/** Whose Pro it is: the signed-in account, or `null` when signed out. */
export type Who = string | null;

export function serializeCache(who: Who, state: ProState): string {
  return JSON.stringify({ who, ...state });
}

/** The saved answer, if it is readable and not another account's. */
export function parseCache(raw: string | null | undefined, who: Who | undefined): ProState | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const v = value as Record<string, unknown>;
    // Signed out, or not known yet who is signed in: the last answer stands, as Pro belongs to
    // the Google Play account (D13).
    if (typeof who === 'string' && v.who !== who) return null;
    if (typeof v.active !== 'boolean') return null;
    if (v.expiresAt !== null && typeof v.expiresAt !== 'number') return null;
    return {
      active: v.active,
      expiresAt: v.expiresAt,
      trial: v.trial === true,
      renews: v.renews === true,
    };
  } catch {
    return null;
  }
}
