import { router } from 'expo-router';

import { EntriesScreen } from '@/features/entries';

export default function EntriesRoute() {
  // `navigate`, unlike `push`, opens one screen even if you tap twice.
  return (
    <EntriesScreen onOpen={(id) => router.navigate({ pathname: '/entry/[id]', params: { id } })} />
  );
}
