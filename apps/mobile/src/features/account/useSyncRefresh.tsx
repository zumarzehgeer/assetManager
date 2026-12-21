import { RefreshControl } from 'react-native';

import { useTheme } from '@/theme';

import { useAccount } from './account';
import { useToastAttempt } from './useAttempt';

/** Pull-to-refresh that syncs. Nothing at all in a build or a state where there is no sync. */
export function useSyncRefresh() {
  const account = useAccount();
  const { colors } = useTheme();
  const { busy, attempt } = useToastAttempt();

  if (!account.enabled || !account.signedIn) return undefined;
  return (
    <RefreshControl
      refreshing={busy}
      colors={[colors.accent]}
      onRefresh={() => void attempt(account.syncNow)}
    />
  );
}
