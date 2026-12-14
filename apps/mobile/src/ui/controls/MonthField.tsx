import { formatMonth, type Month } from '@asset-manager/core';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Chip } from './Chip';
import { YearStepper } from './YearStepper';

export interface MonthFieldProps {
  value: Month;
  onChange: (value: Month) => void;
}

/** Any month of any year, such as a loan's last payment: the year, then the month. */
export function MonthField({ value, onChange }: MonthFieldProps) {
  const { spacing } = useTheme();
  const year = value.slice(0, 4);
  const month = value.slice(5);

  return (
    <View style={{ gap: spacing.sm }}>
      <YearStepper
        year={year}
        onPrevious={() => onChange(`${Number(year) - 1}-${month}`)}
        onNext={() => onChange(`${Number(year) + 1}-${month}`)}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map(
          (option) => (
            <Chip
              key={option}
              label={formatMonth(option).slice(0, 3)}
              selected={option === value}
              onPress={() => onChange(option)}
            />
          ),
        )}
      </View>
    </View>
  );
}
