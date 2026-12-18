import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from './Button';
import { IconButton } from './IconButton';
import { Text } from '../primitives/Text';

export interface MonthSwitcherProps {
  /** For example "December 2026". The screen works out the dates. */
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  /** True on the current month: there is nothing later to show. */
  nextDisabled?: boolean;
  /** Offered on any other month, as the way straight back. */
  onThisMonth?: () => void;
}

export function MonthSwitcher({
  label,
  onPrevious,
  onNext,
  nextDisabled = false,
  onThisMonth,
}: MonthSwitcherProps) {
  const row = (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon={ChevronLeft} label="Previous month" onPress={onPrevious} />
      <Text variant="heading" align="center" style={{ flex: 1 }} accessibilityLiveRegion="polite">
        {label}
      </Text>
      <IconButton icon={ChevronRight} label="Next month" onPress={onNext} disabled={nextDisabled} />
    </View>
  );
  if (!onThisMonth || nextDisabled) return row;
  return (
    <View>
      {row}
      <View style={{ alignItems: 'center' }}>
        <Button label="This month" variant="ghost" onPress={onThisMonth} />
      </View>
    </View>
  );
}
