import { router } from 'expo-router';

import { LiabilitiesScreen } from '@/features/liabilities';

export default function LiabilitiesRoute() {
  return (
    <LiabilitiesScreen
      onAdd={() => router.push('/liability-form')}
      onEdit={(id) => router.push({ pathname: '/liability-form', params: { id } })}
    />
  );
}
