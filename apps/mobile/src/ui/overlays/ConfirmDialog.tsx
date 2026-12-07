import { Modal, StyleSheet, View } from 'react-native';

import { useReduceMotion, useTheme } from '@/theme';

import { Button } from '../controls/Button';
import { Text } from '../primitives/Text';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Use for deleting or wiping: the confirm button turns into a warning style. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { colors, radius, spacing } = useTheme();
  const reduceMotion = useReduceMotion();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onCancel}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={[styles.backdrop, { backgroundColor: colors.overlay, padding: spacing.xl }]}>
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={{
            backgroundColor: colors.surfaceRaised,
            borderRadius: radius.sheet,
            padding: spacing.xl,
            gap: spacing.md,
          }}
        >
          <Text variant="heading">{title}</Text>
          {message ? <Text color="textMuted">{message}</Text> : null}
          <View style={[styles.actions, { gap: spacing.sm, marginTop: spacing.sm }]}>
            <Button label={cancelLabel} variant="ghost" onPress={onCancel} />
            <Button
              label={confirmLabel}
              variant={destructive ? 'destructive' : 'primary'}
              onPress={onConfirm}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
