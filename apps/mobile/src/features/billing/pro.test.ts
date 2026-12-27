import { canAddAsset, NO_PRO, parseCache, serializeCache, stillPro, type ProState } from './pro';

const active: ProState = { active: true, expiresAt: 5_000, trial: false, renews: true };

describe('stillPro', () => {
  it('is on until it ends', () => {
    expect(stillPro(active, 4_999)).toBe(true);
    expect(stillPro(active, 5_000)).toBe(false);
  });
  it('has no end when none is given', () => {
    expect(stillPro({ ...active, expiresAt: null }, Number.MAX_SAFE_INTEGER)).toBe(true);
  });
  it('is off when never bought', () => {
    expect(stillPro(NO_PRO, 0)).toBe(false);
  });
});

describe('the saved answer', () => {
  it('comes back for the same account', () => {
    expect(parseCache(serializeCache('u1', active), 'u1')).toEqual(active);
  });
  it('is not used for another account', () => {
    expect(parseCache(serializeCache('u1', active), 'u2')).toBeNull();
    expect(parseCache(serializeCache(null, active), 'u1')).toBeNull();
  });
  it('is taken when signed out, or before it is known who is signed in', () => {
    expect(parseCache(serializeCache('u1', active), null)).toEqual(active);
    expect(parseCache(serializeCache('u1', active), undefined)).toEqual(active);
  });
  it.each([undefined, null, '', 'nonsense', '[]', '{"who":null}', '{"who":null,"active":1}'])(
    'ignores %p',
    (raw) => {
      expect(parseCache(raw, null)).toBeNull();
    },
  );
});

describe('canAddAsset', () => {
  it('lets a free account have two, counting every one', () => {
    expect(canAddAsset(0, false)).toBe(true);
    expect(canAddAsset(1, false)).toBe(true);
    expect(canAddAsset(2, false)).toBe(false);
    expect(canAddAsset(9, false)).toBe(false);
  });
  it('has no limit with Pro', () => {
    expect(canAddAsset(500, true)).toBe(true);
  });
});
