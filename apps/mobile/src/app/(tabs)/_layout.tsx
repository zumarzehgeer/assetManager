import { Redirect, router, Tabs } from 'expo-router';
import { Ellipsis, House, List, Wallet, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ONBOARDING_DONE, usePendingEntries, useSetting } from '@/db';
import { QuickAddSheet } from '@/features/entries';
import { useGenerateRecurring } from '@/features/recurring';
import { Tour } from '@/features/tour';
import { useToday } from '@/lib';
import { headerOptions, SET_UP_SCREEN } from '@/shell';
import { fontFamily, ICON_STROKE, useTheme } from '@/theme';
import { Fab } from '@/ui';

/**
 * The selected tab gets a soft pill behind its icon as well as the blue colour,
 * so colour is never the only sign of which tab you are on.
 */
function TabIcon({
  icon: Icon,
  color,
  focused,
}: {
  icon: LucideIcon;
  color: ColorValue;
  focused: boolean;
}) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={{
        width: 56,
        height: 30,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors.accentSoft : 'transparent',
      }}
    >
      <Icon color={color} size={22} strokeWidth={focused ? ICON_STROKE + 0.5 : ICON_STROKE} />
    </View>
  );
}

const TABS = [
  { name: 'index', title: 'Home', icon: House },
  { name: 'entries', title: 'Entries', icon: List },
  { name: 'assets', title: 'Assets', icon: Wallet },
  { name: 'more', title: 'More', icon: Ellipsis },
] as const;

/** Height of the tab bar above the system navigation, plus a gap. */
const FAB_ABOVE_TABS = 72;

export default function TabLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);
  const onboarded = useSetting(ONBOARDING_DONE);
  useGenerateRecurring(useToday());
  /** Repeating entries waiting on Home, counted on its tab. */
  const waiting = usePendingEntries()?.length ?? 0;

  if (onboarded === undefined) return null;
  if (onboarded === null) return <Redirect href="/onboarding" />;

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
          tabBarLabelStyle: { fontFamily: fontFamily.medium, fontSize: 13 },
          ...headerOptions(colors),
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        {TABS.map(({ name, title, icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              ...(name === 'index' && waiting > 0
                ? {
                    tabBarBadge: waiting,
                    tabBarBadgeStyle: {
                      backgroundColor: colors.highlight,
                      color: colors.onHighlight,
                    },
                    tabBarAccessibilityLabel: `${title}, ${waiting} to confirm`,
                  }
                : {}),
              tabBarIcon: ({ color, focused }) => (
                <TabIcon icon={icon} color={color} focused={focused} />
              ),
            }}
          />
        ))}
      </Tabs>
      <Fab bottom={insets.bottom + FAB_ABOVE_TABS} onPress={() => setAdding(true)} />
      <QuickAddSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onSetUp={(kind) => router.push(SET_UP_SCREEN[kind])}
      />
      <Tour fabBottom={FAB_ABOVE_TABS} tabs={TABS.map((tab) => tab.name)} />
    </View>
  );
}
