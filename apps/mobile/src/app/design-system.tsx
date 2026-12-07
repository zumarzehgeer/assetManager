import { Redirect } from 'expo-router';

import { DesignSystemScreen } from '@/dev/DesignSystemScreen';

/** Development builds only; release builds send you home. */
export default function DesignSystemRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <DesignSystemScreen />;
}
