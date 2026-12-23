import { router } from 'expo-router';

import { PaywallScreen } from '@/features/billing';

export default function PaywallRoute() {
  return (
    <PaywallScreen onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
  );
}
