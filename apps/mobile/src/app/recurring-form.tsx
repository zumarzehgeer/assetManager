import { router, useLocalSearchParams } from 'expo-router';

import { RecurringFormScreen } from '@/features/recurring';

export default function RecurringFormRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <RecurringFormScreen id={id} onDone={() => router.back()} />;
}
