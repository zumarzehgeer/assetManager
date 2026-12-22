/** Runs a form's action, with a busy flag, and the words to show if it fails. */
import { useCallback, useState } from 'react';

import { Text, useToast } from '@/ui';

import { messageFor, type Words } from './messages';

export function useAttempt() {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const attempt = useCallback(async (work: () => Promise<void>, words?: Words) => {
    setBusy(true);
    setFailure(null);
    try {
      await work();
    } catch (error) {
      setFailure(messageFor(error, words));
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, failure, setFailure, attempt };
}

/** Says why a form's action failed, for a screen reader too. */
export function Failure({ message }: { message: string | null }) {
  return message ? (
    <Text color="negative" accessibilityRole="alert">
      {message}
    </Text>
  ) : null;
}

/** The same for a button that isn't in a form: a failure is told in a toast. */
export function useToastAttempt() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const attempt = useCallback(
    async (work: () => Promise<unknown>) => {
      setBusy(true);
      try {
        await work();
      } catch (error) {
        toast.show({ message: messageFor(error) });
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  return { busy, attempt };
}
