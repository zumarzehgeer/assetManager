/**
 * The first look around: four tips on the real buttons, shown once after setup. Short on
 * purpose, skippable, and offered again under More.
 */
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setSetting, TOUR_DONE, useSetting } from '@/db';
import { useTheme } from '@/theme';
import { CoachMark, FAB_SIZE, type CoachTarget } from '@/ui';

/** The tab bar's height above the system's own bar. */
const TAB_BAR = 49;

const STEPS = [
  {
    tab: null,
    title: 'Add money in or out',
    message: 'Tap + from any tab. Type the amount, then tap what it was for. That saves it.',
  },
  {
    tab: 'entries',
    title: 'Everything you logged',
    message: 'Entries lists it month by month. Tap one to change it, or swipe left to delete it.',
  },
  {
    tab: 'assets',
    title: 'What earns for you',
    message:
      'Add a rented room, a deposit or a client under Assets and log what it earns. Home shows what that pays for.',
  },
  {
    tab: 'more',
    title: 'Everything else',
    message: 'More has Essentials, Liabilities, Runway, Recurring, Categories and Settings.',
  },
] as const;

export interface TourProps {
  /** How far above the screen's bottom edge, past the system bar, the + button sits. */
  fabBottom: number;
  /** The tab bar's route names, left to right. */
  tabs: readonly string[];
}

export function Tour({ fabBottom, tabs }: TourProps) {
  const done = useSetting(TOUR_DONE);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { spacing } = useTheme();
  const [index, setIndex] = useState(0);
  /** Closed here at once, even if remembering it fails. */
  const [closed, setClosed] = useState(false);

  // Any later change to the setting, such as "show me again", reopens the question.
  const [seen, setSeen] = useState(done);
  if (done !== seen) {
    setSeen(done);
    setClosed(false);
  }

  const step = STEPS[index];
  if (done === undefined || done === 'yes' || closed || !step) return null;

  const finish = () => {
    setClosed(true);
    setIndex(0);
    // If this fails, the tips simply show again next time.
    void setSetting(TOUR_DONE, 'yes').catch(() => {});
  };

  const target: CoachTarget =
    step.tab === null
      ? {
          centerX: width - spacing.lg - FAB_SIZE / 2,
          bottom: insets.bottom + fabBottom - spacing.xs,
          width: FAB_SIZE + spacing.xs * 2,
          height: FAB_SIZE + spacing.xs * 2,
        }
      : {
          centerX: (width * (tabs.indexOf(step.tab) + 0.5)) / tabs.length,
          bottom: insets.bottom,
          width: width / tabs.length,
          height: TAB_BAR,
        };
  const last = index === STEPS.length - 1;

  return (
    <CoachMark
      target={target}
      title={step.title}
      message={step.message}
      progress={`${index + 1} of ${STEPS.length}`}
      actionLabel={last ? 'Got it' : 'Next'}
      onAction={last ? finish : () => setIndex(index + 1)}
      onSkip={finish}
      onBack={index > 0 ? () => setIndex(index - 1) : undefined}
      skipLabel={last ? undefined : 'Skip tour'}
    />
  );
}
