import { categorySchema } from '@asset-manager/contracts';

import { uuidv7 } from './ids';

const zeros = new Uint8Array(10);
const ones = new Uint8Array(10).fill(255);

describe('uuidv7', () => {
  it('puts the time first and marks version and variant', () => {
    expect(uuidv7(0x0123456789ab, zeros)).toBe('01234567-89ab-7000-8000-000000000000');
    expect(uuidv7(0x0123456789ab, ones)).toBe('01234567-89ab-7fff-bfff-ffffffffffff');
  });

  it('sorts by time, whatever the random part is', () => {
    expect(uuidv7(1_800_000_000_000, ones) < uuidv7(1_800_000_000_001, zeros)).toBe(true);
  });

  it('passes the schema every record ID is checked against', () => {
    const id = uuidv7(Date.now(), ones);
    expect(categorySchema.shape.id.safeParse(id).success).toBe(true);
  });
});
