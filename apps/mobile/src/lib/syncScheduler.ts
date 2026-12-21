/** When to sync: shortly after a change, at once when asked, and again after a failure. */

/** Lets a few quick edits go up together (plan section 7, point 1). */
export const AFTER_CHANGE_MS = 5_000;
/** Waits between tries while the server can't be reached; the last one repeats. */
export const RETRY_MS = [5_000, 30_000, 120_000, 600_000];

export function createSyncScheduler({
  run,
  isTemporary,
  onError,
}: {
  run: () => Promise<void>;
  isTemporary: (error: unknown) => boolean;
  onError: (error: unknown) => void;
}) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let stopped = false;
  /** A change is waiting for its sync, which a retry mustn't push back. */
  let pending = false;

  const later = (ms: number) => {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(() => void now(), ms);
  };

  async function now() {
    clearTimeout(timer);
    pending = false;
    if (stopped) return;
    try {
      await run();
      failures = 0;
    } catch (error) {
      onError(error);
      if (!isTemporary(error)) return;
      const wait = RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)] as number;
      if (!pending) later(wait);
    }
  }

  return {
    /** App opened, pulled to refresh, or back online. */
    now,
    /** Something was written here. */
    changed() {
      pending = true;
      later(AFTER_CHANGE_MS);
    },
    /** At sign-out. */
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
