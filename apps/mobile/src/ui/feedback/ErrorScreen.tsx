import { TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme, ICON_STROKE } from '@/theme';

import { Button } from '../controls/Button';
import { Text } from '../primitives/Text';

export interface ErrorScreenProps {
  onRetry?: () => void;
}

/** Shown by the error boundary. Plan Phase 3: "Something went wrong. Your data is safe." */
export function ErrorScreen({ onRetry }: ErrorScreenProps) {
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
      <TriangleAlert size={40} strokeWidth={ICON_STROKE} color={colors.warning} />
      <Text variant="title" align="center">
        Something went wrong
      </Text>
      <Text color="textMuted" align="center">
        Your data is safe. Try again, and if it keeps happening, restart the app.
      </Text>
      {onRetry ? <Button label="Try again" onPress={onRetry} /> : null}
    </View>
  );
}
