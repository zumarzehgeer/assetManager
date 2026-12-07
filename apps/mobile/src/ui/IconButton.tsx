import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type PressableProps } from 'react-native';

import { ICON_STROKE, MIN_TOUCH, useTheme, type ColorTokens } from '@/theme';

export interface IconButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  icon: LucideIcon;
  /** Required: icon-only buttons must say what they do (accessibility rule). */
  label: string;
  color?: keyof ColorTokens;
  size?: number;
}

export function IconButton({
  icon: Icon,
  label,
  color = 'text',
  size = 24,
  disabled,
  ...rest
}: IconButtonProps) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => ({
        width: MIN_TOUCH,
        height: MIN_TOUCH,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.accentSoft : 'transparent',
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Icon size={size} strokeWidth={ICON_STROKE} color={colors[color]} />
    </Pressable>
  );
}
