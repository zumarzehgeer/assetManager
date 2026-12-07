import { describe, expect, it } from 'vitest';

import { entryWindowStart } from './window';

const today = '2026-12-07';

describe('entryWindowStart', () => {
  it('is usually the start of the month a year ago', () => {
    expect(entryWindowStart({ today, snapshotDate: null, balanceDates: [] })).toBe('2025-12-01');
    expect(entryWindowStart({ today, snapshotDate: '2026-11-01', balanceDates: [] })).toBe(
      '2025-12-01',
    );
  });

  it('reaches back to an older balance you typed in', () => {
    const input = { today, snapshotDate: '2025-06-01', balanceDates: ['2024-02-10'] };
    expect(entryWindowStart(input)).toBe('2024-02-10');
    expect(entryWindowStart({ ...input, balanceDates: [] })).toBe('2025-06-01');
  });
});
