import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { MIN_TOUCH, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  hint?: string;
  /** Sits inside the box, before what you type, such as "₹". */
  prefix?: string;
}

export function TextField({
  label,
  error,
  hint,
  prefix,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const { colors, typography, radius, spacing } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          {...rest}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            typography.body,
            {
              minHeight: MIN_TOUCH,
              paddingHorizontal: spacing.md,
              paddingLeft: prefix ? spacing.md * 2 + spacing.sm : spacing.md,
              borderRadius: radius.control,
              borderWidth: focused ? 2 : 1,
              borderColor: error ? colors.negative : focused ? colors.accent : colors.borderStrong,
              backgroundColor: colors.surface,
              color: colors.text,
            },
          ]}
        />
        {prefix ? (
          // The label says the unit, so a screen reader has no use for this.
          <Text
            color="textMuted"
            accessibilityElementsHidden
            importantForAccessibility="no"
            pointerEvents="none"
            style={{ position: 'absolute', left: spacing.md }}
          >
            {prefix}
          </Text>
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" color="negative">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
