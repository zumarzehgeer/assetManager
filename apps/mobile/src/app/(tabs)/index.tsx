import { House } from 'lucide-react-native';

import { EmptyState, Screen } from '@/ui';

export default function HomeScreen() {
  return (
    <Screen>
      <EmptyState
        icon={House}
        title="Your month at a glance"
        message="Income, spending, net cash flow, freedom ratio and runway will show here."
      />
    </Screen>
  );
}
