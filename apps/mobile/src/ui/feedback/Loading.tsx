import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/theme';

/** Reads from the phone are usually instant; only a slow one shows anything. */
const DELAY_MS = 300;

export function Loading() {
  const { colors, spacing } = useTheme();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={{ padding: spacing.xxl, minHeight: 80 }}
    >
      {slow ? <ActivityIndicator size="large" color={colors.accent} /> : null}
    </View>
  );
}
