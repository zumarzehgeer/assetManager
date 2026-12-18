import { useEffect } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReduceMotion, useTheme } from '@/theme';

import { Button } from '../controls/Button';
import { Text } from '../primitives/Text';

/** Where the thing being explained sits, measured from the left and bottom of the screen. */
export interface CoachTarget {
  centerX: number;
  bottom: number;
  width: number;
  height: number;
}

export interface CoachMarkProps {
  target: CoachTarget;
  title: string;
  message: string;
  /** For example "1 of 4". */
  progress: string;
  actionLabel: string;
  /** The button, and a tap on the highlighted control itself. */
  onAction: () => void;
  onSkip: () => void;
  /** What the phone's Back button does. Without it, Back skips. */
  onBack?: () => void;
  skipLabel?: string;
}

/** Thick enough for the dimming to reach every edge of the screen from any target. */
const SHADE = 2000;
const ARROW = 14;

/** A tip that dims the screen except for one control, and points at it. */
export function CoachMark({
  target,
  title,
  message,
  progress,
  actionLabel,
  onAction,
  onSkip,
  onBack,
  skipLabel,
}: CoachMarkProps) {
  const { colors, spacing, radius } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const round = Math.min(target.width, target.height) / 2;
  const cardBottom = target.bottom + target.height + spacing.lg;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${title}. ${message}`);
  }, [title, message]);

  return (
    <Modal
      visible
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onBack ?? onSkip}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={{ flex: 1, overflow: 'hidden' }}>
        {/* A ring so wide that it shades everything but the hole in the middle. */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: target.centerX - target.width / 2 - SHADE,
            bottom: target.bottom - SHADE,
            width: target.width + SHADE * 2,
            height: target.height + SHADE * 2,
            borderWidth: SHADE,
            borderRadius: round + SHADE,
            borderColor: colors.overlay,
          }}
        />
        {/* People tap what is pointed at. Screen readers have the button instead. */}
        <Pressable
          testID="coach-target"
          accessible={false}
          onPress={onAction}
          style={{
            position: 'absolute',
            left: target.centerX - target.width / 2,
            bottom: target.bottom,
            width: target.width,
            height: target.height,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: target.centerX - ARROW / 2,
            bottom: cardBottom - ARROW / 2,
            width: ARROW,
            height: ARROW,
            backgroundColor: colors.surfaceRaised,
            transform: [{ rotate: '45deg' }],
          }}
        />
        <View
          accessibilityViewIsModal
          style={{
            position: 'absolute',
            left: spacing.lg,
            width: width - spacing.lg * 2,
            bottom: cardBottom,
            // With a large font the words scroll, and the buttons stay in reach.
            maxHeight: height - cardBottom - insets.top - spacing.lg,
            gap: spacing.sm,
            padding: spacing.lg,
            borderRadius: radius.card,
            backgroundColor: colors.surfaceRaised,
          }}
        >
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: spacing.sm }}>
            <Text variant="heading" accessibilityRole="header">
              {title}
            </Text>
            <Text>{message}</Text>
          </ScrollView>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: spacing.sm,
            }}
          >
            <Text variant="caption" color="textMuted" style={{ flex: 1 }}>
              {progress}
            </Text>
            {skipLabel ? <Button label={skipLabel} variant="ghost" onPress={onSkip} /> : null}
            <Button label={actionLabel} onPress={onAction} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
