import { renderHook } from '@testing-library/react-native';

import { useEntries } from './hooks';

let mockLive: { data: unknown[]; updatedAt?: Date; error?: Error };
jest.mock('drizzle-orm/expo-sqlite', () => ({ useLiveQuery: () => mockLive }));
jest.mock('./client', () => {
  const chain: unknown = new Proxy(() => chain, { get: () => chain });
  return { getDb: () => chain };
});

describe('useEntries', () => {
  it('is undefined until the first read finishes', async () => {
    mockLive = { data: [] };
    const { result } = await renderHook(() => useEntries('2026-11'));
    expect(result.current).toBeUndefined();
  });

  it("never hands back another month's rows while the new ones load", async () => {
    const november = ['november rows'];
    const december = ['december rows'];
    mockLive = { data: november, updatedAt: new Date() };
    const { result, rerender } = await renderHook(
      ({ month }: { month: string }) => useEntries(month),
      { initialProps: { month: '2026-11' } },
    );
    expect(result.current).toEqual(november);

    // Drizzle keeps the old data until the new query answers.
    await rerender({ month: '2026-12' });
    expect(result.current).toBeUndefined();

    mockLive = { data: december, updatedAt: new Date() };
    await rerender({ month: '2026-12' });
    expect(result.current).toEqual(december);
  });
});
