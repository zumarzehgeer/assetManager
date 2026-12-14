import { router } from 'expo-router';

import { RecurringScreen } from '@/features/recurring';

export default function RecurringRoute() {
  return (
    <RecurringScreen
      onAdd={() => router.push('/recurring-form')}
      onEdit={(id) => router.push({ pathname: '/recurring-form', params: { id } })}
      onOpenEntry={(id) => router.push({ pathname: '/entry/[id]', params: { id } })}
    />
  );
}
