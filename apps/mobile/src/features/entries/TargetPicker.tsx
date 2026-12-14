import type { EntryKind } from '@asset-manager/core';
import { Ellipsis } from 'lucide-react-native';
import { useState } from 'react';

import { CategoryGrid, Text } from '@/ui';

import type { Target } from './model';

/** Two rows of four, the last tile being "More". */
const SHOWN_AT_FIRST = 7;
const MORE = 'more';

const NOTHING_TO_PICK: Record<EntryKind, string> = {
  expense: 'You have no spending categories. Add one under More → Categories.',
  income: 'You have no income categories. Add one under More → Categories.',
  asset_cost: 'A cost belongs to an asset. Add one on the Assets tab first.',
  liability_payment: 'An EMI belongs to a loan you are still paying. See More → Liabilities.',
};

export interface TargetPickerProps {
  kind: EntryKind;
  targets: Target[];
  selectedId?: string | null;
  onPick: (target: Target) => void;
}

export function TargetPicker({ kind, targets, selectedId, onPick }: TargetPickerProps) {
  const [expanded, setExpanded] = useState(false);

  if (targets.length === 0) return <Text color="textMuted">{NOTHING_TO_PICK[kind]}</Text>;

  const selectedIsHidden = targets.findIndex((t) => t.id === selectedId) >= SHOWN_AT_FIRST;
  const collapsed = !expanded && !selectedIsHidden && targets.length > SHOWN_AT_FIRST + 1;
  const items = collapsed
    ? [...targets.slice(0, SHOWN_AT_FIRST), { id: MORE, label: 'More', icon: Ellipsis }]
    : targets;

  return (
    <CategoryGrid
      items={items}
      selectedId={selectedId}
      onSelect={(id) => {
        const target = targets.find((t) => t.id === id);
        if (target) onPick(target);
        else setExpanded(true);
      }}
    />
  );
}
