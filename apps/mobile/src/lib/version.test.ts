import { isOlderVersion } from './version';

describe('isOlderVersion', () => {
  it('compares each part as a number', () => {
    expect(isOlderVersion('1.2.3', '1.2.4')).toBe(true);
    expect(isOlderVersion('1.9.0', '1.10.0')).toBe(true);
    expect(isOlderVersion('2.0.0', '1.99.99')).toBe(false);
  });

  it('is not older when equal', () => {
    expect(isOlderVersion('1.2.3', '1.2.3')).toBe(false);
  });
});
