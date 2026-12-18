import { useEffect, useMemo, useState, type ReactNode, type Ref } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MIN_TOUCH, useReduceMotion, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** To move the contents, for example back to the top. */
  scrollRef?: Ref<ScrollViewInstance>;
}

/** How far the handle must be dragged down (or flicked) before the sheet closes. */
const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 0.8;

/**
 * Bottom sheet for Quick add and forms. Close it by dragging the handle down,
 * tapping the dimmed area, or pressing Back.
 */
export function Sheet({ visible, onClose, title, children, scrollRef }: SheetProps) {
  const { colors, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [dragY] = useState(() => new Animated.Value(0));

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => dragY.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DISTANCE || g.vy > CLOSE_VELOCITY) {
            // Leave it where the finger let go and slide out from there; reset on next open.
            onClose();
            return;
          }
          Animated.spring(dragY, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
        },
      }),
    [dragY, onClose],
  );

  useEffect(() => {
    if (visible) dragY.setValue(0);
  }, [visible, dragY]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* Lifts the sheet above the keyboard when a text field has focus. */}
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <Animated.View
          accessibilityViewIsModal
          style={{
            maxHeight: '92%',
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            paddingHorizontal: spacing.lg,
            paddingBottom: insets.bottom + spacing.lg,
            gap: spacing.sm,
            transform: [{ translateY: dragY }],
          }}
        >
          <View
            {...panResponder.panHandlers}
            // Tall enough to catch with a thumb, even without a title.
            style={{ minHeight: MIN_TOUCH, paddingTop: spacing.sm, gap: spacing.md }}
          >
            <View
              style={[
                styles.handle,
                { backgroundColor: colors.borderStrong, borderRadius: radius.full },
              ]}
            />
            {title ? (
              <Text variant="heading" accessibilityRole="header">
                {title}
              </Text>
            ) : null}
          </View>
          <ScrollView
            ref={scrollRef}
            style={styles.body}
            contentContainerStyle={{ gap: spacing.lg }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  body: {
    flexGrow: 0,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
  },
});
