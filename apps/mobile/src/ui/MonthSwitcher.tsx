import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';

import { IconButton } from './IconButton';
import { Text } from './Text';

export interface MonthSwitcherProps {
  /** For example "December 2026". The screen works out the dates. */
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  /** True on the current month: there is nothing later to show. */
  nextDisabled?: boolean;
}

export function MonthSwitcher({
  label,
  onPrevious,
  onNext,
  nextDisabled = false,
}: MonthSwitcherProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon={ChevronLeft} label="Previous month" onPress={onPrevious} />
      <Text variant="heading" align="center" style={{ flex: 1 }} accessibilityLiveRegion="polite">
        {label}
      </Text>
      <IconButton
        icon={ChevronRight}
        label="Next month"
        onPress={onNext}
        disabled={nextDisabled}
        color={nextDisabled ? 'border' : 'text'}
      />
    </View>
  );
}
