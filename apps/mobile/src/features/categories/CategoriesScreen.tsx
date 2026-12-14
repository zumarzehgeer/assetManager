/** Add, rename, re-icon, reorder and archive categories (plan section 10). */
import type { CategoryKind } from '@asset-manager/core';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { getWrites, useCategories } from '@/db';
import { useTheme } from '@/theme';
import {
  Button,
  Card,
  IconButton,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
  useAction,
  Loading,
  Text,
} from '@/ui';

import { CategorySheet, type CategoryTarget } from './CategorySheet';
import { categoryIcon } from './icons';
import { moved } from './order';

const KIND_SEGMENTS: { value: CategoryKind; label: string }[] = [
  { value: 'expense', label: 'Spending' },
  { value: 'income', label: 'Income' },
];

export function CategoriesScreen() {
  const { colors } = useTheme();
  const categories = useCategories();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [editing, setEditing] = useState<CategoryTarget | null>(null);

  const ofKind = (categories ?? []).filter((c) => c.kind === kind);
  const active = ofKind.filter((c) => !c.archived);
  const archived = ofKind.filter((c) => c.archived);

  const run = useAction();
  // One move at a time: the next one must start from the new order.
  const move = (id: string, step: -1 | 1) =>
    run(async () => {
      for (const row of moved(active, id, step)) {
        await getWrites().update('categories', row.id, { sortOrder: row.sortOrder });
      }
    });

  const add = () => {
    const last = Math.max(-1, ...(categories ?? []).map((c) => c.sortOrder));
    setEditing({ kind, sortOrder: last + 1 });
  };

  return (
    <Screen>
      <SegmentedControl
        segments={KIND_SEGMENTS}
        value={kind}
        onChange={setKind}
        accessibilityLabel="Kind of category"
      />
      {active.length > 0 ? (
        <Card flush>
          {active.map((c, i) => (
            <View
              key={c.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderBottomWidth: i < active.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}
            >
              <View style={{ flex: 1 }}>
                <ListRow
                  icon={categoryIcon(c.icon)}
                  title={c.name}
                  onPress={() => setEditing({ category: c })}
                />
              </View>
              <IconButton
                icon={ArrowUp}
                size={20}
                color="textMuted"
                label={`Move ${c.name} up`}
                onPress={() => void move(c.id, -1)}
                disabled={i === 0}
              />
              <IconButton
                icon={ArrowDown}
                size={20}
                color="textMuted"
                label={`Move ${c.name} down`}
                onPress={() => void move(c.id, 1)}
                disabled={i === active.length - 1}
              />
            </View>
          ))}
        </Card>
      ) : categories === undefined ? (
        <Loading />
      ) : (
        <Text color="textMuted">
          {kind === 'expense' ? 'No spending categories.' : 'No income categories.'} Add one below.
        </Text>
      )}
      <Button label="Add category" icon={Plus} variant="secondary" onPress={add} fullWidth />

      {archived.length > 0 ? (
        <>
          <SectionHeader title="Archived" />
          <Card flush>
            {archived.map((c, i) => (
              <ListRow
                key={c.id}
                icon={categoryIcon(c.icon)}
                title={c.name}
                onPress={() => setEditing({ category: c })}
                chevron
                divider={i < archived.length - 1}
              />
            ))}
          </Card>
        </>
      ) : null}

      <CategorySheet target={editing} onClose={() => setEditing(null)} />
    </Screen>
  );
}
