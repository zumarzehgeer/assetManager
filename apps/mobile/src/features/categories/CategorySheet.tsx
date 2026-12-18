/** Add a category, or rename, re-icon, archive or bring back one. */
import { ASSET_PURCHASES_CATEGORY_ID, type CategoryKind } from '@asset-manager/core';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getWrites } from '@/db';
import { ICON_STROKE, MIN_TOUCH, useTheme } from '@/theme';
import { Button, SAVE_FAILED, Sheet, Text, TextField, useAction, useToast } from '@/ui';

import { CATEGORY_ICONS } from './icons';

export interface EditableCategory {
  id: string;
  name: string;
  icon: string;
  archived: boolean;
}

/** An existing category, or the kind of the one being added. */
export type CategoryTarget =
  { category: EditableCategory } | { kind: CategoryKind; sortOrder: number };

export interface CategorySheetProps {
  /** `null` keeps the sheet closed. */
  target: CategoryTarget | null;
  onClose: () => void;
}

export function CategorySheet({ target, onClose }: CategorySheetProps) {
  const title = target && 'category' in target ? 'Edit category' : 'New category';
  return (
    <Sheet visible={target !== null} onClose={onClose} title={title}>
      {target ? <CategoryForm target={target} onDone={onClose} /> : null}
    </Sheet>
  );
}

function CategoryForm({ target, onDone }: { target: CategoryTarget; onDone: () => void }) {
  const { colors, spacing, radius } = useTheme();
  const existing = 'category' in target ? target.category : null;
  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? 'circle-ellipsis');
  const [error, setError] = useState<string>();
  const [failed, setFailed] = useState(false);
  const toast = useToast();
  const finish = useAction({ once: true, onError: () => setFailed(true) });

  const done = (message: string) => {
    onDone();
    toast.show({ message });
  };

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('Give it a name.');
    setFailed(false);
    void finish(async () => {
      if ('category' in target) {
        await getWrites().update('categories', target.category.id, { name: trimmed, icon });
      } else {
        await getWrites().create('categories', {
          name: trimmed,
          kind: target.kind,
          icon,
          colour: 'slate',
          sortOrder: target.sortOrder,
          isEssential: false,
          monthlyBudgetPaise: null,
          archived: false,
        });
      }
      done('Category saved');
    });
  };

  const setArchived = (archived: boolean) => {
    if (!existing) return;
    setFailed(false);
    void finish(async () => {
      await getWrites().update('categories', existing.id, { archived });
      done(archived ? 'Category archived' : 'Category brought back');
    });
  };

  // The app files asset purchases here itself, so it can't be put away.
  const canArchive = existing !== null && existing.id !== ASSET_PURCHASES_CATEGORY_ID;

  return (
    <View style={{ gap: spacing.lg }}>
      <TextField
        label="Name"
        value={name}
        onChangeText={(next) => {
          setName(next);
          setError(undefined);
        }}
        error={error}
        maxLength={80}
      />
      <View style={{ gap: spacing.sm }}>
        <Text variant="label" color="textMuted">
          Icon
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => {
            const selected = key === icon;
            return (
              <Pressable
                key={key}
                onPress={() => setIcon(key)}
                accessibilityRole="button"
                accessibilityLabel={`Icon: ${key.replace(/-\d+$/, '').replace(/-/g, ' ')}`}
                accessibilityState={{ selected }}
                style={({ pressed }) => ({
                  width: MIN_TOUCH,
                  height: MIN_TOUCH,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.full,
                  borderWidth: 1,
                  borderColor: selected ? colors.accent : colors.borderStrong,
                  backgroundColor: selected || pressed ? colors.accentSoft : 'transparent',
                })}
              >
                <Icon size={22} strokeWidth={ICON_STROKE} color={colors.accent} />
              </Pressable>
            );
          })}
        </View>
      </View>
      {failed ? (
        <Text color="negative" accessibilityRole="alert">
          {SAVE_FAILED}
        </Text>
      ) : null}
      <Button label="Save category" onPress={save} fullWidth />
      {canArchive ? (
        <>
          <Button
            label={existing.archived ? 'Bring back' : 'Archive'}
            variant="secondary"
            onPress={() => setArchived(!existing.archived)}
            fullWidth
          />
          {existing.archived ? null : (
            <Text variant="caption" color="textMuted">
              Archived categories stay on old entries but are no longer offered for new ones.
            </Text>
          )}
        </>
      ) : null}
    </View>
  );
}
