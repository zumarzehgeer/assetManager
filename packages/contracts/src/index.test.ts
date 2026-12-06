import { describe, expect, it } from 'vitest';

import { API_VERSION } from './index';

describe('@asset-manager/contracts', () => {
  it('uses the v1 API prefix', () => {
    expect(API_VERSION).toBe('v1');
  });
});
