import { categorySchema } from '@asset-manager/contracts';

import { uuidv5, uuidv7 } from './ids';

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

describe('uuidv5', () => {
  // The example in RFC 9562, appendix A.4.
  it('matches the standard', () => {
    expect(uuidv5('6ba7b810-9dad-11d1-80b4-00c04fd430c8', 'www.example.com')).toBe(
      '2ed6657d-e927-568b-95e1-2665a8aea6a2',
    );
  });

  it('handles a name longer than one block, and differs by name', () => {
    const namespace = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
    const long = 'x'.repeat(100);
    expect(uuidv5(namespace, long)).toBe('897f5b43-a3c8-582d-9c8d-9cfe358a534d');
    expect(uuidv5(namespace, long)).not.toBe(uuidv5(namespace, `${long}x`));
  });
});
