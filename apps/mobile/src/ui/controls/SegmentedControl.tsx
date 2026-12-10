import { Pressable, View } from 'react-native';

import { MIN_TOUCH, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface Segment<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const { colors, radius, spacing } = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        padding: spacing.xs,
        gap: spacing.xs,
        borderRadius: radius.control + 4,
        backgroundColor: colors.accentSoft,
      }}
    >
      {segments.map((segment) => {
        const selected = segment.value === value;
        return (
          <Pressable
            key={segment.value}
            onPress={() => {
              if (!selected) onChange(segment.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={segment.label}
            style={{
              flex: 1,
              minHeight: MIN_TOUCH,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: spacing.xs,
              borderRadius: radius.control,
              backgroundColor: selected ? colors.accent : 'transparent',
            }}
          >
            <Text
              variant="label"
              color={selected ? 'onAccent' : 'text'}
              numberOfLines={2}
              align="center"
            >
              {segment.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
