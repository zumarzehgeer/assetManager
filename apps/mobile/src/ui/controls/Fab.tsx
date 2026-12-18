import { Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { useTheme } from '@/theme';

export interface FabProps extends Omit<PressableProps, 'children' | 'style'> {
  label?: string;
  /** Distance from the bottom edge, e.g. to sit above the tab bar. */
  bottom?: number;
}

export const FAB_SIZE = 60;

/** The global "+" button that opens Quick add. */
export function Fab({ label = 'Add entry', bottom = 16, ...rest }: FabProps) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.fab,
        {
          bottom,
          right: spacing.lg,
          borderRadius: radius.full,
          backgroundColor: colors.accent,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Plus size={28} strokeWidth={2.25} color={colors.onAccent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    width: FAB_SIZE,
    height: FAB_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});
