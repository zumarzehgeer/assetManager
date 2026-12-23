/** Says what Pro would add where a free account runs into it. */
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Button, Card, Text } from '@/ui';

export interface UpgradeCardProps {
  title: string;
  message: string;
  onUpgrade: () => void;
}

export function UpgradeCard({ title, message, onUpgrade }: UpgradeCardProps) {
  const { spacing } = useTheme();
  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <Text variant="heading">{title}</Text>
        <Text color="textMuted">{message}</Text>
        <Button label="See Pro" variant="secondary" onPress={onUpgrade} fullWidth />
      </View>
    </Card>
  );
}
