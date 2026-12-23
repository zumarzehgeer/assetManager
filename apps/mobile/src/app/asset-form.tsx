import { router, useLocalSearchParams } from 'expo-router';

import { AssetFormScreen } from '@/features/assets';

export default function AssetFormRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <AssetFormScreen
      id={id}
      onDone={() => router.back()}
      onUpgrade={() => router.replace('/paywall')}
    />
  );
}
