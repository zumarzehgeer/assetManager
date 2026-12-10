import { router, useLocalSearchParams } from 'expo-router';

import { EntryEditScreen } from '@/features/entries';

export default function EditEntryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EntryEditScreen id={id} onDone={() => router.back()} />;
}
