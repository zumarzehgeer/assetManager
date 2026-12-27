/**
 * Rows that stay up to date. Drizzle's own `useLiveQuery` reads again for every single row that
 * changes, so a first sync of thousands of rows would keep every open screen busy. This one
 * reads at once for the first change, then at most once every `PAUSE_MS` while more arrive.
 */
import { getTableName, type Table } from 'drizzle-orm';
import { useEffect, useState } from 'react';

import { onTableChange } from './client';

export const PAUSE_MS = 100;

/** A Drizzle select: it can be awaited more than once, and knows its main table. */
export interface LiveSource extends PromiseLike<unknown[]> {
  _: { result: unknown };
}

const tableOf = (query: LiveSource) =>
  getTableName((query as unknown as { config: { table: Table } }).config.table);

interface Live {
  data: unknown[];
  updatedAt?: Date;
  error?: unknown;
}

/** `key` names what the query asks for; the rows of the last key stay until the new ones come. */
export function useLiveRows(query: LiveSource, key: string): Live {
  const [live, setLive] = useState<Live>({ data: [] });

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let again = false;

    const read = () =>
      void query.then(
        (data) => {
          if (!stopped) setLive({ data, updatedAt: new Date() });
        },
        (error: unknown) => {
          if (!stopped) setLive((last) => ({ ...last, error }));
        },
      );
    const changed = () => {
      if (timer !== undefined) {
        again = true;
        return;
      }
      read();
      timer = setTimeout(() => {
        timer = undefined;
        if (!again) return;
        again = false;
        changed();
      }, PAUSE_MS);
    };

    read();
    const stop = onTableChange(tableOf(query), changed);
    return () => {
      stopped = true;
      clearTimeout(timer);
      stop();
    };
    // The query is made anew on every render; only its key says whether it asks something else.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return live;
}
