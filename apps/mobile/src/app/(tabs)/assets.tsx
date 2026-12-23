import { router } from 'expo-router';

import { AssetsScreen } from '@/features/assets';

export default function AssetsRoute() {
  return (
    <AssetsScreen
      onAdd={() => router.push('/asset-form')}
      onUpgrade={() => router.push('/paywall')}
      onOpen={(id) => router.push({ pathname: '/asset/[id]', params: { id } })}
    />
  );
}
