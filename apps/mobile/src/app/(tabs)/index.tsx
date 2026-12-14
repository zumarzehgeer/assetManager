import { router } from 'expo-router';

import { HomeScreen } from '@/features/home';

export default function HomeRoute() {
  return (
    <HomeScreen
      onSetUpEssentials={() => router.push('/essentials')}
      onOpenRunway={() => router.push('/runway')}
      onOpenEntry={(id) => router.push({ pathname: '/entry/[id]', params: { id } })}
    />
  );
}
