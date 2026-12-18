import { router } from 'expo-router';
import {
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
import { Card, ListRow, Screen, SectionHeader, useAction } from '@/ui';

export default function MoreScreen() {
  const run = useAction();
  return (
    <Screen>
      <Card flush>
        <ListRow
          icon={ShieldCheck}
          title="Essentials"
          onPress={() => router.push('/essentials')}
          chevron
          divider
        />
        <ListRow
          icon={Landmark}
          title="Liabilities"
          onPress={() => router.push('/liabilities')}
          chevron
          divider
        />
        <ListRow
          icon={Gauge}
          title="Runway"
          onPress={() => router.push('/runway')}
          chevron
          divider
        />
        <ListRow
          icon={CalendarClock}
          title="Recurring"
          onPress={() => router.push('/recurring')}
          chevron
          divider
        />
        <ListRow
          icon={Tags}
          title="Categories"
          onPress={() => router.push('/categories')}
          chevron
          divider
        />
        <ListRow
          icon={Settings}
          title="Settings"
          onPress={() => router.push('/settings')}
          chevron
          divider
        />
        <ListRow
          icon={Compass}
          title="How to get around"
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
            />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
