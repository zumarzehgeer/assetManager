import { Redirect } from 'expo-router';

import { HomePreviewScreen } from '@/dev/HomePreviewScreen';

/** Development builds only; release builds send you home. */
export default function HomePreviewRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <HomePreviewScreen />;
}
