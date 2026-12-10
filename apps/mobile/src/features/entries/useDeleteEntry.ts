import { useCallback, useRef } from 'react';

import { getWrites } from '@/db';
import { ACTION_FAILED, useToast } from '@/ui';

/** Deletes straight away and offers Undo, instead of asking first. */
export function useDeleteEntry() {
  const toast = useToast();
  /** A row can be swiped again before the list has caught up. */
  const deleting = useRef(new Set<string>());

  return useCallback(
    async (id: string) => {
      if (deleting.current.has(id)) return;
      deleting.current.add(id);
      try {
        await getWrites().remove('entries', id);
        toast.show({
          message: 'Entry deleted',
          actionLabel: 'Undo',
          onAction: () =>
            void getWrites()
              .restore('entries', id)
              .catch(() => toast.show({ message: ACTION_FAILED })),
        });
      } catch {
        toast.show({ message: ACTION_FAILED });
      } finally {
        deleting.current.delete(id);
      }
    },
    [toast],
  );
}
