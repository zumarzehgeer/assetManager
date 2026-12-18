import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { ICON_STROKE, MIN_TOUCH, useTheme, type ColorTokens } from '@/theme';

import { Text } from '../primitives/Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  loading?: boolean;
  fullWidth?: boolean;
}

interface VariantColors {
  background: keyof ColorTokens | 'transparent';
  text: keyof ColorTokens;
  border?: keyof ColorTokens;
}

const variantColors: Record<ButtonVariant, VariantColors> = {
  primary: { background: 'accent', text: 'onAccent' },
  secondary: { background: 'surface', text: 'text', border: 'borderStrong' },
  ghost: { background: 'transparent', text: 'accent' },
  destructive: { background: 'transparent', text: 'negative', border: 'negative' },
};

export function Button({
  label,
  variant = 'primary',
  icon: Icon,
  loading = false,
  fullWidth = false,
  disabled,
  ...rest
}: ButtonProps) {
  const { colors, radius, spacing } = useTheme();
  const v = variantColors[variant];
  const isDisabled = disabled || loading;
  const textColor = colors[v.text];

  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      // The visible words, unless a row of like buttons needs telling apart.
      accessibilityLabel={rest.accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          borderRadius: radius.control,
          paddingHorizontal: spacing.xl,
          backgroundColor: v.background === 'transparent' ? 'transparent' : colors[v.background],
          borderColor: v.border ? colors[v.border] : 'transparent',
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={[styles.content, { gap: spacing.sm }]}>
          {Icon ? <Icon size={18} strokeWidth={ICON_STROKE} color={textColor} /> : null}
          <Text variant="label" style={{ color: textColor }}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
