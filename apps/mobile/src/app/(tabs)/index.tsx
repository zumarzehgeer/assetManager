import { router } from 'expo-router';

import { HomeScreen } from '@/features/home';

export default function HomeRoute() {
  return (
    <HomeScreen
      onSetUpEssentials={() => router.push('/essentials')}
      onOpenRunway={() => router.push('/runway')}
      // `at` makes a second tap on the same row count as a new request.
      onOpenMoney={(kind, month) =>
        router.navigate({ pathname: '/entries', params: { month, kind, at: String(Date.now()) } })
      }
      onOpenEssential={(id) => router.push({ pathname: '/essentials', params: { edit: id } })}
      onOpenLiabilities={() => router.push('/liabilities')}
      onAddAsset={() => router.push('/asset-form')}
      onOpenBackup={() => router.push('/settings')}
      onOpenEntry={(id) => router.push({ pathname: '/entry/[id]', params: { id } })}
    />
  );
}
