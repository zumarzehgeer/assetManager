import {
  addDays,
  addMonths,
  formatDay,
  formatMonth,
  lastDayOfMonth,
  monthOf,
  weekday,
  type DateString,
  type Month,
} from '@asset-manager/core';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { MIN_TOUCH, useTheme } from '@/theme';

import { Chip } from './Chip';
import { MonthSwitcher } from './MonthSwitcher';
import { YearStepper } from './YearStepper';
import { Text } from '../primitives/Text';

export interface DateFieldProps {
  value: DateString;
  /** The latest date that can be picked: money that hasn't moved yet isn't logged. */
  today: DateString;
  onChange: (value: DateString) => void;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** "Today" and "Yesterday" in one tap; any earlier day from a small calendar. */
export function DateField({ value, today, onChange }: DateFieldProps) {
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => monthOf(value));
  const yesterday = addDays(today, -1);
  const other = value !== today && value !== yesterday;

  const pick = (date: DateString) => {
    onChange(date);
    setOpen(false);
  };

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Chip label="Today" selected={value === today} onPress={() => pick(today)} />
        <Chip label="Yesterday" selected={value === yesterday} onPress={() => pick(yesterday)} />
        <Chip
          label={other ? formatDay(value, today) : 'Another day'}
          icon={CalendarDays}
          selected={other}
          onPress={() => {
            setMonth(monthOf(value));
            setOpen(!open);
          }}
        />
      </View>
      {open ? (
        <Calendar month={month} value={value} today={today} onMonth={setMonth} onPick={pick} />
      ) : null}
    </View>
  );
}

function Calendar({
  month,
  value,
  today,
  onMonth,
  onPick,
}: {
  month: Month;
  value: DateString;
  today: DateString;
  onMonth: (month: Month) => void;
  onPick: (date: DateString) => void;
}) {
  const { colors, radius } = useTheme();
  const length = Number(lastDayOfMonth(month).slice(8));
  const blanks = weekday(`${month}-01`);
  const days = Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const cell = { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <View>
      <YearStepper
        year={month.slice(0, 4)}
        onPrevious={() => onMonth(addMonths(month, -12))}
        onNext={() => {
          const next = addMonths(month, 12);
          onMonth(next > monthOf(today) ? monthOf(today) : next);
        }}
        nextDisabled={month.slice(0, 4) >= today.slice(0, 4)}
      />
      <MonthSwitcher
        label={formatMonth(month)}
        onPrevious={() => onMonth(addMonths(month, -1))}
        onNext={() => onMonth(addMonths(month, 1))}
        nextDisabled={month >= monthOf(today)}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {WEEKDAYS.map((name, i) => (
          <View key={i} style={cell}>
            <Text variant="caption" color="textMuted">
              {name}
            </Text>
          </View>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <View key={`blank-${i}`} style={cell} />
        ))}
        {days.map((date) => {
          const selected = date === value;
          const future = date > today;
          return (
            <Pressable
              key={date}
              onPress={() => onPick(date)}
              disabled={future}
              accessibilityRole="button"
              accessibilityLabel={`${Number(date.slice(8))} ${formatMonth(month)}`}
              accessibilityState={{ selected, disabled: future }}
              style={({ pressed }) => [
                cell,
                {
                  minHeight: MIN_TOUCH,
                  borderRadius: radius.control,
                  backgroundColor: pressed ? colors.accentSoft : 'transparent',
                },
              ]}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: radius.full,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected ? colors.accent : 'transparent',
                  opacity: future ? 0.5 : 1,
                }}
              >
                <Text variant="label" color={selected ? 'onAccent' : 'text'} tabular>
                  {Number(date.slice(8))}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
