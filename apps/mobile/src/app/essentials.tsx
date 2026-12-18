import { useLocalSearchParams } from 'expo-router';

import { EssentialsScreen } from '@/features/essentials';

export default function EssentialsRoute() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  return <EssentialsScreen initialEditingId={edit} />;
}
