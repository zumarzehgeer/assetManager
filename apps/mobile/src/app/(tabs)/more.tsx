import { router } from 'expo-router';
import {
  Bug,
  CalendarClock,
  Compass,
  Database,
  Gauge,
  House,
  Landmark,
  Palette,
  Settings,
  ShieldCheck,
  Tags,
} from 'lucide-react-native';

import { setSetting, TOUR_DONE } from '@/db';
import { reportError } from '@/shell';
import { Card, ListRow, Screen, SectionHeader, useAction, useToast } from '@/ui';

export default function MoreScreen() {
  const run = useAction();
  const toast = useToast();
  return (
    <Screen>
      <SectionHeader title="Your numbers" />
      <Card flush>
        <ListRow
          icon={ShieldCheck}
          title="Essentials"
          subtitle="The costs you can't cut"
          onPress={() => router.push('/essentials')}
          chevron
          divider
        />
        <ListRow
          icon={Landmark}
          title="Liabilities"
          subtitle="Loans and EMIs you owe"
          onPress={() => router.push('/liabilities')}
          chevron
          divider
        />
        <ListRow
          icon={Gauge}
          title="Runway"
          subtitle="How long your cash lasts"
          onPress={() => router.push('/runway')}
          chevron
          divider
        />
        <ListRow
          icon={CalendarClock}
          title="Recurring"
          subtitle="Entries that repeat each month"
          onPress={() => router.push('/recurring')}
          chevron
          divider
        />
        <ListRow
          icon={Tags}
          title="Categories"
          subtitle="What you spend and earn on"
          onPress={() => router.push('/categories')}
          chevron
        />
      </Card>

      <SectionHeader title="App" />
      <Card flush>
        <ListRow
          icon={Settings}
          title="Settings"
          subtitle="Theme, app lock and export"
          onPress={() => router.push('/settings')}
          chevron
          divider
        />
        <ListRow
          icon={Compass}
          title="How to get around"
          subtitle="Show the four tips again"
          onPress={() =>
            void run(async () => {
              await setSetting(TOUR_DONE, 'no');
              router.navigate('/');
            })
          }
        />
      </Card>

      {__DEV__ ? (
        <>
          <SectionHeader title="Developer" />
          <Card flush>
            <ListRow
              icon={Palette}
              title="Design system"
              subtitle="Every component in both themes"
              onPress={() => router.push('/design-system')}
              chevron
              divider
            />
            <ListRow
              icon={House}
              title="Home preview"
              subtitle="The home screen with sample data"
              onPress={() => router.push('/preview-home')}
              chevron
              divider
            />
            <ListRow
              icon={Database}
              title="Database check"
              subtitle="Add a test row and see that it stays"
              onPress={() => router.push('/database')}
              chevron
              divider
            />
            <ListRow
              icon={Bug}
              title="Send a test crash report"
              subtitle="Reaches Sentry only when this build has a DSN"
              onPress={() => {
                const sent = reportError(new Error('Test report from the Developer section'));
                toast.show({
                  message: sent ? 'Test report sent' : 'This build has no crash reports',
                });
              }}
            />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
