import { router, useLocalSearchParams } from 'expo-router';

import { LiabilityFormScreen } from '@/features/liabilities';

export default function LiabilityFormRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <LiabilityFormScreen id={id} onDone={() => router.back()} />;
}
