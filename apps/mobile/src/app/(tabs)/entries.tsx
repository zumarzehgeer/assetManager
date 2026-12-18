import { router, useLocalSearchParams } from 'expo-router';

import { EntriesScreen, type EntriesRequest } from '@/features/entries';
import { SET_UP_SCREEN } from '@/shell';

export default function EntriesRoute() {
  // Set when a figure on Home was tapped.
  const { month, kind, at } = useLocalSearchParams<Partial<EntriesRequest>>();
  // `navigate`, unlike `push`, opens one screen even if you tap twice.
  return (
    <EntriesScreen
      onSetUp={(kind) => router.push(SET_UP_SCREEN[kind])}
      request={month && kind && at ? { month, kind, at } : undefined}
      onOpen={(id) => router.navigate({ pathname: '/entry/[id]', params: { id } })}
    />
  );
}
