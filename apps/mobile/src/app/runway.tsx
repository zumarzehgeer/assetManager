import { router } from 'expo-router';

import { RunwayScreen } from '@/features/runway';

export default function RunwayRoute() {
  return <RunwayScreen onSetUpEssentials={() => router.push('/essentials')} />;
}
