import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';

import { IconButton } from './IconButton';
import { Text } from '../primitives/Text';

export interface YearStepperProps {
  year: string;
  onPrevious: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
}

export function YearStepper({ year, onPrevious, onNext, nextDisabled }: YearStepperProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon={ChevronLeft} label="Previous year" onPress={onPrevious} />
      <Text variant="heading" align="center" style={{ flex: 1 }} accessibilityLiveRegion="polite">
        {year}
      </Text>
      <IconButton icon={ChevronRight} label="Next year" onPress={onNext} disabled={nextDisabled} />
    </View>
  );
}
