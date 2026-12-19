import type { DayOfMonth } from '@asset-manager/core';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { dayText } from '@/features/entries';
import { MIN_TOUCH, useTheme } from '@/theme';
import { Chip, Text } from '@/ui';

const DAYS: DayOfMonth[] = [...Array.from({ length: 28 }, (_, i) => i + 1), 'last'];

export interface DayOfMonthPickerProps {
  value: DayOfMonth;
  onChange: (day: DayOfMonth) => void;
}

/** 1 to 28, or the last day: every day a month is sure to have. */
export function DayOfMonthPicker({ value, onChange }: DayOfMonthPickerProps) {
  const { colors, radius, spacing } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ alignItems: 'flex-start' }}>
        <Chip
          label={`Repeats ${dayText(value)}`}
          icon={CalendarDays}
          onPress={() => setOpen(!open)}
        />
      </View>
      {open ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {DAYS.map((day) => (
            <Pressable
              key={day}
              onPress={() => {
                onChange(day);
                setOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={day === 'last' ? 'Last day' : `Day ${day}`}
              accessibilityState={{ selected: day === value }}
              style={({ pressed }) => ({
                // Seven to a row, with "Last day" on a row of its own.
                width: day === 'last' ? '100%' : `${100 / 7}%`,
                minHeight: MIN_TOUCH,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius.control,
                backgroundColor: day === value || pressed ? colors.accentSoft : 'transparent',
              })}
            >
              <Text variant="label" color={day === value ? 'accent' : 'text'} tabular>
                {day === 'last' ? 'Last day' : day}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
