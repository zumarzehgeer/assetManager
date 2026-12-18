import type { EntryKind } from '@asset-manager/core';
import { Ellipsis } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Button, CategoryGrid, Text } from '@/ui';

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

const SET_UP_LABELS: Record<EntryKind, string> = {
  expense: 'Add a category',
  income: 'Add a category',
  asset_cost: 'Add asset',
  liability_payment: 'Open Liabilities',
};

export interface TargetPickerProps {
  /** Offers a way to fill an empty list, where leaving the screen loses nothing much. */
  onSetUp?: () => void;
  kind: EntryKind;
  targets: Target[];
  selectedId?: string | null;
  onPick: (target: Target) => void;
}

export function TargetPicker({ kind, targets, selectedId, onPick, onSetUp }: TargetPickerProps) {
  const { spacing } = useTheme();
  const [expanded, setExpanded] = useState(false);

  if (targets.length === 0) {
    return (
      <View style={{ gap: spacing.md }}>
        <Text color="textMuted">{NOTHING_TO_PICK[kind]}</Text>
        {onSetUp ? (
          <Button label={SET_UP_LABELS[kind]} variant="secondary" onPress={onSetUp} />
        ) : null}
      </View>
    );
  }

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
