import { act, renderHook } from '@testing-library/react-native';

import { useToday } from './useToday';

afterEach(() => jest.useRealTimers());

it('moves on at midnight while the app stays open', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 27, 23, 59, 0) });
  const { result, unmount } = await renderHook(() => useToday());
  expect(result.current).toBe('2026-12-27');
  await act(async () => {
    await jest.advanceTimersByTimeAsync(62_000);
  });
  expect(result.current).toBe('2026-12-28');
  await act(async () => {
    await jest.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
  });
  expect(result.current).toBe('2026-12-29');
  await unmount();
});
