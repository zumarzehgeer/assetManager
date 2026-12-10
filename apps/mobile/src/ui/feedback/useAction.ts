import { useCallback, useRef } from 'react';

import { useToast } from '../overlays/Toast';

/** What to say when a tap didn't do what it asked. */
export const ACTION_FAILED = "That didn't work. Try again.";
export const SAVE_FAILED = "That didn't save. Try again.";

export interface ActionOptions {
  /** For an action that closes its form: once it succeeds, further taps do nothing. */
  once?: boolean;
  /** Say it somewhere else, for example inside a sheet, which covers toasts. */
  onError?: () => void;
}

/**
 * Runs what a tap asks for: a second tap while it is still running is ignored, and a failure
 * is always told to the user.
 */
export function useAction({ once = false, onError }: ActionOptions = {}) {
  const toast = useToast();
  const busy = useRef(false);

  return useCallback(
    async (action: () => Promise<unknown>) => {
      if (busy.current) return;
      busy.current = true;
      try {
        await action();
        busy.current = once;
      } catch {
        busy.current = false;
        if (onError) onError();
        else toast.show({ message: ACTION_FAILED });
      }
    },
    [once, onError, toast],
  );
}
