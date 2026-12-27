import { act, renderHook } from '@testing-library/react-native';

import { settings } from './schema';
import { openTestDb } from './testing/testDb';
import { PAUSE_MS, useLiveRows, type LiveSource } from './useLiveRows';

let mockChanged: () => void = () => {};
const mockStop = jest.fn();
jest.mock('./client', () => ({
  onTableChange: (name: string, listener: () => void) => {
    expect(name).toBe('settings');
    mockChanged = listener;
    return mockStop;
  },
}));

const wait = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('shows a change at once, and reads a flood of them only now and then', async () => {
  const { db } = await openTestDb();
  let reads = 0;
  const query = db.select().from(settings);
  const counted = new Proxy(query, {
    get(target, name) {
      if (name === 'then') reads += 1;
      const value = Reflect.get(target, name) as unknown;
      return typeof value === 'function' ? value.bind(target) : value;
    },
  }) as unknown as LiveSource;

  const { result, unmount } = await renderHook(() => useLiveRows(counted, 'all'));
  await wait(0);
  expect(result.current.updatedAt).toBeDefined();
  expect(result.current.data).toEqual([]);

  await db.insert(settings).values({ key: 'theme', value: 'dark' });
  await act(async () => mockChanged());
  expect(result.current.data).toHaveLength(1);

  reads = 0;
  await db.insert(settings).values({ key: 'tour_done', value: 'yes' });
  await act(async () => {
    for (let i = 0; i < 1000; i++) mockChanged();
  });
  await wait(PAUSE_MS * 3);
  expect(result.current.data).toHaveLength(2);
  expect(reads).toBeLessThanOrEqual(2);

  await unmount();
  expect(mockStop).toHaveBeenCalled();
});
