import { router } from 'expo-router';
import {
  CalendarClock,
  Database,
  Gauge,
  House,
  Landmark,
  Palette,
  Settings,
  ShieldCheck,
  Tags,
} from 'lucide-react-native';

import { Card, ListRow, Screen, SectionHeader } from '@/ui';

export default function MoreScreen() {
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
