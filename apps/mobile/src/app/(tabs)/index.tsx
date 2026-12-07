import { House } from 'lucide-react-native';

import { EmptyState, Screen } from '@/ui';

export default function HomeScreen() {
  return (
    <Screen>
      <EmptyState
        icon={House}
        title="Your month at a glance"
        message="How much of your essentials your assets pay for, what came in and went out, and how long your cash lasts."
      />
    </Screen>
  );
}
