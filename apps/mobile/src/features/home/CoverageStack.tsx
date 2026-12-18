import {
  allocateCoverage,
  formatINR,
  formatPercent,
  spokenINR,
  type CoveredEssential,
  type Essential,
  type Paise,
} from '@asset-manager/core';
import { Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { ICON_STROKE, useReduceMotionSetting, useTheme } from '@/theme';
import { Button, Text } from '@/ui';

export interface CoverageStackProps {
  essentials: Essential[];
  /** This month's income from assets, in paise. */
  assetIncomePaise: Paise;
  /** For example "in December". Completes "Your assets paid for 42% of your essentials …". */
  periodLabel?: string;
  /** A figure to read this one against, for example "Last month: 38%". */
  comparison?: string;
  /** Shown when no essentials are set up yet: opens the Essentials screen. */
  onSetUpEssentials?: () => void;
  /** Tapping a bill opens it. */
  onOpenEssential?: (id: string) => void;
}

/**
 * The home screen's answer to "are my assets paying for my life yet?".
 * Asset income fills the essentials largest bill first. The fill animates once on mount.
 */
export function CoverageStack({
  essentials,
  assetIncomePaise,
  periodLabel,
  comparison,
  onSetUpEssentials,
  onOpenEssential,
}: CoverageStackProps) {
  const { spacing, motion } = useTheme();
  const reduceMotion = useReduceMotionSetting();
  const coverage = allocateCoverage(essentials, assetIncomePaise);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // Wait until the setting is known, so the fill never animates for someone who turned animations off.
    if (reduceMotion === null) return;
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: motion.reveal,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduceMotion, motion.reveal]);

  if (coverage.rows.length === 0) {
    // Chosen, but none has a budget or any spending yet, so there is nothing to fill.
    const chosen = essentials.length > 0;
    return (
      <View style={{ gap: spacing.md }}>
        <Text variant="heading">
          {chosen
            ? 'What do your essentials cost?'
            : 'How much of your life do your assets pay for?'}
        </Text>
        <Text color="textMuted">
          {chosen
            ? 'Add a rough monthly amount to each, and income from your assets can fill them.'
            : "Mark the costs you can't cut, like rent and groceries. Income from your assets then fills them, largest bill first."}
        </Text>
        {onSetUpEssentials ? (
          <Button
            label={chosen ? 'Add amounts' : 'Choose essentials'}
            onPress={onSetUpEssentials}
          />
        ) : null}
      </View>
    );
  }

  const spare = coverage.sparePaise > 0 && coverage.percent === 100;
  const period = periodLabel ? ` ${periodLabel}` : '';
  const spareText = spare ? `, with ${formatINR(coverage.sparePaise)} to spare` : '';
  // Assets that cost more than they earned make the ratio negative (plan 5.3).
  const lost = Math.max(0, -assetIncomePaise);
  const percentText = formatPercent(coverage.percent);
  const note = lost
    ? `Your assets cost ${formatINR(lost)} more than they earned.`
    : assetIncomePaise === 0
      ? 'Log income from an asset and it fills these bills, largest first.'
      : '';
  const spokenNote = lost ? `Your assets cost ${spokenINR(lost)} more than they earned.` : note;
  // One label for the whole block, so it must say everything the block shows.
  const summary = [
    `Your assets paid for ${percentText} of your essentials${period}`,
    `Essentials total ${spokenINR(coverage.totalPaise)}${
      spare ? `, with ${spokenINR(coverage.sparePaise)} to spare` : ''
    }`,
    comparison ?? '',
    spokenNote,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View style={{ gap: spacing.xl }}>
      <View accessible accessibilityLabel={summary} style={{ gap: spacing.xs }}>
        <Text color="textMuted">Your assets paid for</Text>
        <Text variant="hero" tabular>
          {percentText}
        </Text>
        <Text color="textMuted">
          of {formatINR(coverage.totalPaise)} in essentials{period}
          {spareText}
        </Text>
        {comparison ? <Text color="textMuted">{comparison}</Text> : null}
        {note ? (
          <Text variant="caption" color="textMuted">
            {note}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: spacing.lg }}>
        {coverage.rows.map((row) => (
          <CoverageRow key={row.id} row={row} progress={progress} onOpen={onOpenEssential} />
        ))}
      </View>
    </View>
  );
}

function CoverageRow({
  row,
  progress,
  onOpen,
}: {
  row: CoveredEssential;
  progress: Animated.Value;
  onOpen?: (id: string) => void;
}) {
  const { colors, spacing, radius } = useTheme();
  const paidFor = row.share >= 1;
  const percent = Math.floor((row.coveredPaise * 100) / row.paise);
  const status = paidFor ? 'paid for' : percent > 0 ? `${percent}% paid for` : 'not covered yet';

  return (
    <Pressable
      accessible
      onPress={onOpen && (() => onOpen(row.id))}
      disabled={!onOpen}
      accessibilityRole={onOpen ? 'button' : undefined}
      accessibilityLabel={`${row.label}, ${spokenINR(row.paise)}, ${status}`}
      style={({ pressed }) => ({ gap: spacing.sm, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Text numberOfLines={1} style={{ flexShrink: 1 }}>
          {row.label}
        </Text>
        {paidFor ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Check size={14} strokeWidth={ICON_STROKE + 0.75} color={colors.accent} />
            <Text variant="caption" color="accent">
              Paid for
            </Text>
          </View>
        ) : percent > 0 ? (
          <Text variant="caption" color="textMuted" tabular>
            {percent}%
          </Text>
        ) : null}
        <Text color="textMuted" tabular style={{ marginLeft: 'auto' }}>
          {formatINR(row.paise)}
        </Text>
      </View>
      <View
        style={{
          height: 8,
          borderRadius: radius.full,
          backgroundColor: colors.accentSoft,
          overflow: 'hidden',
        }}
      >
        <Animated.View
          style={{
            width: `${row.share * 100}%`,
            height: '100%',
            borderRadius: radius.full,
            backgroundColor: colors.accent,
            transformOrigin: 'left',
            transform: [{ scaleX: progress }],
          }}
        />
      </View>
    </Pressable>
  );
}
