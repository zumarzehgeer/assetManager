import { Switch as RNSwitch, View } from 'react-native';

import { MIN_TOUCH, useTheme } from '@/theme';

import { Text } from './Text';

export interface SwitchProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}

/** A labelled on/off row. The whole row is one accessible control. */
export function Switch({ label, description, value, onValueChange, disabled }: SwitchProps) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        minHeight: MIN_TOUCH,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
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
      <RNSwitch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor={colors.surfaceRaised}
      />
    </View>
  );
}
