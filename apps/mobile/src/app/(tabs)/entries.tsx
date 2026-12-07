import { List } from 'lucide-react-native';

import { EmptyState, Screen } from '@/ui';

export default function EntriesScreen() {
  return (
    <Screen>
      <EmptyState
        icon={List}
        title="No entries yet"
        message="Everything you spend and earn will be listed here, grouped by day."
      />
    </Screen>
  );
}
