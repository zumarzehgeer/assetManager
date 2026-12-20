import { describe, expect, it } from 'vitest';

import { createLimiter, LIMITS } from '../src/auth/limits';

describe('limits', () => {
  it('counts a try against every rule or none, and remembers nothing when refusing', () => {
    const limiter = createLimiter();
    const address = LIMITS.loginAddress('1.1.1.1');
    for (let i = 0; i < address.max; i++) limiter.take(address);
    for (let i = 0; i < 50; i++) {
      expect(() => limiter.take(LIMITS.loginEmail(`${i}@example.com`), address)).toThrow();
    }
    expect(limiter.size).toBe(1);
  });
});
