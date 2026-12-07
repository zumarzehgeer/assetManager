import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type PressableProps } from 'react-native';

import { MIN_TOUCH, useTheme, type ColorTokens } from '@/theme';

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
  ...rest
}: IconButtonProps) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => ({
        width: MIN_TOUCH,
        height: MIN_TOUCH,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.border : 'transparent',
      })}
    >
      <Icon size={size} color={colors[color]} />
    </Pressable>
  );
}
