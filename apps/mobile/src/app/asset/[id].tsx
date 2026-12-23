import { router, useLocalSearchParams } from 'expo-router';

import { AssetDetailScreen } from '@/features/assets';

export default function AssetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <AssetDetailScreen
      id={id}
      onEdit={() => router.push({ pathname: '/asset-form', params: { id } })}
      onGone={() => router.back()}
      onUpgrade={() => router.push('/paywall')}
      onOpenEntry={(entryId) => router.push({ pathname: '/entry/[id]', params: { id: entryId } })}
    />
  );
}
