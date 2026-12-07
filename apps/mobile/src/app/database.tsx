import { Redirect } from 'expo-router';

import { DatabaseScreen } from '@/dev/DatabaseScreen';

export default function DatabaseRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <DatabaseScreen />;
}
