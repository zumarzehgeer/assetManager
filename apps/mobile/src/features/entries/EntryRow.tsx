import { useCallback } from 'react';

import { ListRow, Money, SwipeRow } from '@/ui';

import {
  describeEntry,
  kindLabel,
  moneyKind,
  STATUS_LABELS,
  type ListedEntry,
  type Lookup,
} from './model';

export interface EntryRowProps {
  entry: ListedEntry;
  lookup: Lookup;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}

export function EntryRow({ entry, lookup, onOpen, onDelete }: EntryRowProps) {
  const { title, icon } = describeEntry(entry, lookup);
  const remove = useCallback(() => onDelete(entry.id), [onDelete, entry.id]);
  // The note says most; otherwise name the kind when it isn't an everyday expense.
  const about = entry.note ?? (entry.kind === 'expense' ? undefined : kindLabel(entry.kind));
  const status = STATUS_LABELS[entry.status];
  const subtitle = status ? [status, about].filter(Boolean).join(': ') : about;

  return (
    <SwipeRow onDelete={remove}>
      <ListRow
        icon={icon}
        title={title}
        subtitle={subtitle}
        trailing={
          // Not money in or out until confirmed, so no sign or colour.
          <Money paise={entry.amountPaise} kind={status ? 'plain' : moneyKind(entry.kind)} />
        }
        onPress={() => onOpen(entry.id)}
        onDelete={remove}
        divider
      />
    </SwipeRow>
  );
}
