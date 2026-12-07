import { Pressable, Switch as RNSwitch, View } from 'react-native';

import { MIN_TOUCH, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface SwitchProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}

/** A labelled on/off row. The whole row is one control, so it is easy to tap. */
export function Switch({ label, description, value, onValueChange, disabled }: SwitchProps) {
  const { colors, spacing } = useTheme();
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: value, disabled }}
      style={{
        minHeight: MIN_TOUCH,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text>{label}</Text>
        {description ? (
          <Text variant="caption" color="textMuted">
            {description}
          </Text>
        ) : null}
      </View>
      {/* Drawn only: the row above handles taps and screen readers. */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <RNSwitch
          value={value}
          disabled={disabled}
          trackColor={{ false: colors.borderStrong, true: colors.accent }}
          thumbColor={colors.surfaceRaised}
        />
      </View>
    </Pressable>
  );
}
