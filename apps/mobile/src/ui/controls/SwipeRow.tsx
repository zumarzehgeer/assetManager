import { Trash2 } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

import { ICON_STROKE, useReduceMotion, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface SwipeRowProps {
  children: ReactNode;
  onDelete: () => void;
}

/** How far left the row must be dragged to delete it. */
const DELETE_DISTANCE = 110;

/**
 * Swipe a row left to delete it; always offer Undo afterwards. Screen reader users can't
 * swipe like this, so give the row inside the same action (`ListRow`'s `onDelete`).
 */
export function SwipeRow({ children, onDelete }: SwipeRowProps) {
  const { colors, spacing } = useTheme();
  const [x] = useState(() => new Animated.Value(0));
  const reduceMotion = useReduceMotion();

  const panResponder = useMemo(() => {
    const settle = () => {
      if (reduceMotion) x.setValue(0);
      else Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
    };
    return PanResponder.create({
      // Only a clearly sideways drag, so scrolling the list still works.
      onMoveShouldSetPanResponder: (_, g) => g.dx < -12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => x.setValue(Math.min(0, g.dx)),
      onPanResponderRelease: (_, g) => {
        if (g.dx < -DELETE_DISTANCE) onDelete();
        settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [x, onDelete, reduceMotion]);

  return (
    <View>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[
          StyleSheet.absoluteFill,
          styles.behind,
          { backgroundColor: colors.negative, gap: spacing.sm, paddingRight: spacing.xl },
        ]}
      >
        <Trash2 size={20} strokeWidth={ICON_STROKE} color={colors.surface} />
        <Text variant="label" style={{ color: colors.surface }}>
          Delete
        </Text>
      </View>
      <Animated.View
        {...panResponder.panHandlers}
        style={{ backgroundColor: colors.surface, transform: [{ translateX: x }] }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  behind: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
});
