import { Wallet } from 'lucide-react-native';

import { EmptyState, Screen } from '@/ui';

export default function AssetsScreen() {
  return (
    <Screen>
      <EmptyState
        icon={Wallet}
        title="No assets yet"
        message="Add what earns you money (a rented room, a fixed deposit, a freelance client) to see which ones pay."
      />
    </Screen>
  );
}
