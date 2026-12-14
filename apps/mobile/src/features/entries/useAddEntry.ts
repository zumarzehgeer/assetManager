import { useCallback } from 'react';

import { getWrites, type NewValues } from '@/db';
import { ACTION_FAILED, useToast } from '@/ui';

/**
 * Saves a new entry and says so, with Undo. `then` runs between the two, to leave the form.
 * Throws if the save fails, for the form to report.
 */
export function useAddEntry() {
  const toast = useToast();

  return useCallback(
    async (values: NewValues<'entries'>, message: string, then?: () => void) => {
      const id = await getWrites().create('entries', values);
      then?.();
      toast.show({
        message,
        actionLabel: 'Undo',
        onAction: () =>
          void getWrites()
            .remove('entries', id)
            .catch(() => toast.show({ message: ACTION_FAILED })),
      });
    },
    [toast],
  );
}
