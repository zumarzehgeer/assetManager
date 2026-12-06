import { describe, expect, it } from 'vitest';

import { PAISE_PER_RUPEE } from './index';

describe('@asset-manager/core', () => {
  it('counts 100 paise in a rupee', () => {
    expect(PAISE_PER_RUPEE).toBe(100);
  });
});
