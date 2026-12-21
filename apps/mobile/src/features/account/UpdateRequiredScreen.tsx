import { Download } from 'lucide-react-native';
import { View } from 'react-native';

import { ICON_STROKE, useTheme } from '@/theme';
import { Text } from '@/ui';

/** The server no longer serves this version. Nothing is lost: the data stays on the phone. */
export function UpdateRequiredScreen() {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.md,
        padding: spacing.xxl,
        backgroundColor: colors.bg,
      }}
    >
      <Download size={40} strokeWidth={ICON_STROKE} color={colors.accent} />
      <Text variant="title" align="center">
        Please update the app
      </Text>
      <Text color="textMuted" align="center">
        This version is too old to sync. Your data is safe on this phone. Update Asset Manager from
        the Play Store to carry on.
      </Text>
    </View>
  );
}
