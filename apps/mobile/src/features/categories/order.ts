export interface Ordered {
  id: string;
  sortOrder: number;
}

/**
 * Moves one row up or down in a list that is already sorted. Returns the new `sortOrder` of
 * every row that has to change (usually two), or nothing at the end of the list.
 */
export function moved(list: readonly Ordered[], id: string, step: -1 | 1): Ordered[] {
  const from = list.findIndex((row) => row.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= list.length) return [];

  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  // Reuse the same numbers in the new order, forced apart in case two rows shared one.
  let last = -Infinity;
  const slots = list.map((row) => (last = Math.max(row.sortOrder, last + 1)));
  return next
    .map((row, i) => ({ id: row.id, sortOrder: slots[i] as number }))
    .filter((row) => list.find((old) => old.id === row.id)?.sortOrder !== row.sortOrder);
}
