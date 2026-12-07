import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { ICON_STROKE, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface CategoryGridItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

export interface CategoryGridProps {
  /** Pass them already sorted, most recently used first. */
  items: CategoryGridItem[];
  /** In Quick add, tapping a category saves the entry (plan section 10). */
  onSelect: (id: string) => void;
  columns?: number;
}

export function CategoryGrid({ items, onSelect, columns = 4 }: CategoryGridProps) {
  const { colors, spacing, radius } = useTheme();

  return (
    <View style={[styles.grid, { gap: spacing.sm }]}>
      {items.map(({ id, label, icon: Icon }) => (
        <Pressable
          key={id}
          onPress={() => onSelect(id)}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={({ pressed }) => ({
            width: `${100 / columns - 3}%`,
            minHeight: 76,
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.xs,
            padding: spacing.sm,
            borderRadius: radius.card,
            backgroundColor: pressed ? colors.accentSoft : 'transparent',
          })}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.full,
              backgroundColor: colors.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon size={22} strokeWidth={ICON_STROKE} color={colors.accent} />
          </View>
          <Text variant="caption" align="center" numberOfLines={2}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
});
