import { View } from 'react-native';

import { useTheme, type ColorTokens } from '@/theme';

export interface ProgressBarProps {
  /** 0 to 1. Values outside are clamped for drawing; label the real value in text. */
  progress: number;
  /** Read aloud, e.g. "Freedom ratio". */
  label: string;
  tone?: keyof ColorTokens;
  height?: number;
}

export function ProgressBar({ progress, label, tone = 'accent', height = 8 }: ProgressBarProps) {
  const { colors, radius } = useTheme();
  const clamped = Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 1) : 0;
  const percent = Math.round(clamped * 100);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: `${percent} percent` }}
      style={{
        height,
        borderRadius: radius.full,
        backgroundColor: colors.accentSoft,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: `${percent}%`,
          height: '100%',
          borderRadius: radius.full,
          backgroundColor: colors[tone],
        }}
      />
    </View>
  );
}
