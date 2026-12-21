import { AFTER_CHANGE_MS, createSyncScheduler, RETRY_MS } from './syncScheduler';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const setup = (run = jest.fn(async () => {})) => ({
  run,
  scheduler: createSyncScheduler({
    run,
    isTemporary: (error) => error === 'offline',
    onError: () => {},
  }),
});
const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

describe('the sync scheduler', () => {
  it('syncs once after a burst of changes', async () => {
    const { run, scheduler } = setup();
    scheduler.changed();
    await wait(AFTER_CHANGE_MS - 1);
    scheduler.changed();
    await wait(AFTER_CHANGE_MS - 1);
    expect(run).not.toHaveBeenCalled();
    await wait(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('tries again more and more slowly while offline, then stops retrying once it works', async () => {
    const run = jest.fn(async () => {});
    for (let i = 0; i < 3; i++) run.mockRejectedValueOnce('offline');
    const { scheduler } = setup(run);
    await scheduler.now();
    for (const [i, ms] of RETRY_MS.slice(0, 3).entries()) {
      await wait(ms - 1);
      expect(run).toHaveBeenCalledTimes(i + 1);
      await wait(1);
      expect(run).toHaveBeenCalledTimes(i + 2);
    }
    await wait((RETRY_MS.at(-1) ?? 0) * 2);
    expect(run).toHaveBeenCalledTimes(4);
  });

  it('does not retry what trying again cannot fix, or anything once stopped', async () => {
    const run = jest.fn(async () => {
      throw 'session_expired';
    });
    const { scheduler } = setup(run);
    await scheduler.now();
    scheduler.changed();
    scheduler.stop();
    await wait((RETRY_MS.at(-1) ?? 0) * 2);
    expect(run).toHaveBeenCalledTimes(1);
  });
});

it('still syncs a change soon when the run it arrived during fails', async () => {
  let fail: (error: unknown) => void = () => {};
  const run = jest.fn(async () => {});
  // The first failure sets a short retry; the second would set a longer one.
  run.mockRejectedValueOnce('offline');
  const scheduler = createSyncScheduler({ run, isTemporary: () => true, onError: () => {} });
  await scheduler.now();
  run.mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)));
  const second = scheduler.now();
  scheduler.changed();
  fail('offline');
  await second;
  await jest.advanceTimersByTimeAsync(AFTER_CHANGE_MS);
  expect(run).toHaveBeenCalledTimes(3);
});
