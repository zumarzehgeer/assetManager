import { Tabs } from 'expo-router';
import { Ellipsis, House, List, Wallet, type LucideIcon } from 'lucide-react-native';
import { View, type ColorValue } from 'react-native';

import { fontFamily, ICON_STROKE, useTheme } from '@/theme';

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

export default function TabLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fontFamily.medium, fontSize: 12 },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fontFamily.semibold },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <TabIcon icon={icon} color={color} focused={focused} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
