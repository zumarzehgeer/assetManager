import { describe, expect, it } from 'vitest';

import { signupRequestSchema, verifyEmailRequestSchema } from './auth';

const signup = { email: ' Sam@Example.COM ', password: 'eight ch', name: ' Sam ' };

describe('account requests', () => {
  it('writes an email one way, so one address is one account', () => {
    expect(signupRequestSchema.parse(signup)).toMatchObject({
      email: 'sam@example.com',
      name: 'Sam',
    });
  });

  it('wants a password of 8 to 128 characters', () => {
    for (const password of ['seven c', 'x'.repeat(129)]) {
      expect(signupRequestSchema.safeParse({ ...signup, password }).success).toBe(false);
    }
  });

  it('refuses the one character the database cannot store', () => {
    for (const field of ['name', 'deviceName']) {
      expect(signupRequestSchema.safeParse({ ...signup, [field]: 'a\u0000b' }).success).toBe(false);
    }
  });

  it('takes a code of exactly six digits', () => {
    expect(verifyEmailRequestSchema.safeParse({ code: '012345' }).success).toBe(true);
    for (const code of ['12345', '1234567', 'abcdef']) {
      expect(verifyEmailRequestSchema.safeParse({ code }).success).toBe(false);
    }
  });
});
