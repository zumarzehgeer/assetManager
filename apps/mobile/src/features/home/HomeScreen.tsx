/** "Are my assets paying for my life yet?", then the month's money and the runway. */
import {
  addDays,
  addMonths,
  formatDay,
  formatINR,
  formatMonth,
  formatPercent,
  monthOf,
  spokenINR,
  type DateString,
  type Month,
  type Runway,
} from '@asset-manager/core';
import { Download, RefreshCw, Wallet } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  useAssets,
  useCategories,
  useEntriesSince,
  useFirstHistoryDate,
  useLiabilities,
  useSetting,
  LAST_EXPORT,
} from '@/db';
import { useSyncRefresh } from '@/features/account';
import { PendingEntries } from '@/features/recurring';
import { describeRunway, useRunway } from '@/features/runway';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  Button,
  Card,
  Highlight,
  LedgerRow,
  Loading,
  Money,
  MonthSwitcher,
  Screen,
  Text,
} from '@/ui';

import { CoverageStack } from './CoverageStack';
import { homeEntriesFrom, homeNumbers } from './model';

export interface HomeScreenProps {
  onSetUpEssentials: () => void;
  onOpenRunway: () => void;
  onOpenEntry: (id: string) => void;
  /** The entries behind "Money in" or "Money out". */
  onOpenMoney: (kind: 'income' | 'out', month: Month) => void;
  onOpenEssential: (id: string) => void;
  onOpenLiabilities: () => void;
  onAddAsset: () => void;
  /** Where the export is. */
  onOpenBackup: () => void;
}

/** A reminder comes this long after the last export, or after you started. */
const BACKUP_EVERY_DAYS = 7;

export function HomeScreen({
  onSetUpEssentials,
  onOpenRunway,
  onOpenEntry,
  onOpenMoney,
  onOpenEssential,
  onOpenLiabilities,
  onAddAsset,
  onOpenBackup,
}: HomeScreenProps) {
  const { spacing } = useTheme();
  const refreshControl = useSyncRefresh();
  const today = useToday();
  const current = monthOf(today);
  // `null` follows the calendar, so Home moves on when a new month starts.
  const [picked, setPicked] = useState<Month | null>(null);
  const month = picked ?? current;
  const isCurrent = month === current;
  const goTo = (next: Month) => setPicked(next >= current ? null : next);

  const categories = useCategories();
  const firstHistoryDate = useFirstHistoryDate();
  const entries = useEntriesSince(homeEntriesFrom(month));
  const runway = useRunway(today);
  const assets = useAssets();
  const owes = useLiabilities()?.some((l) => l.isActive);
  const lastExport = useSetting(LAST_EXPORT);
  // Not until both are known, so it never flashes up and goes again.
  const unsavedSince = lastExport === undefined ? undefined : (lastExport ?? firstHistoryDate);
  const backupDue = !!unsavedSince && addDays(unsavedSince, BACKUP_EVERY_DAYS) <= today;

  const numbers = useMemo(
    () =>
      categories && entries && firstHistoryDate !== undefined
        ? homeNumbers({ categories, entries, month, today, firstHistoryDate })
        : undefined,
    [categories, entries, month, today, firstHistoryDate],
  );

  return (
    <Screen contentContainerStyle={{ gap: spacing.xxl }} refreshControl={refreshControl}>
      <MonthSwitcher
        label={formatMonth(month)}
        onPrevious={() => goTo(addMonths(month, -1))}
        onNext={() => goTo(addMonths(month, 1))}
        nextDisabled={isCurrent}
        onThisMonth={() => goTo(current)}
      />

      {numbers ? (
        <>
          <CoverageStack
            key={month}
            essentials={numbers.essentials}
            assetIncomePaise={numbers.assetNetPaise}
            periodLabel={isCurrent ? 'so far this month' : `in ${formatMonth(month)}`}
            comparison={
              numbers.lastMonthPercent === null
                ? undefined
                : `Last month: ${formatPercent(numbers.lastMonthPercent)}`
            }
            onSetUpEssentials={onSetUpEssentials}
            onOpenEssential={onOpenEssential}
          />
          {/* Only once there are bills to fill; until then Home asks for those. */}
          {isCurrent && assets?.length === 0 && numbers.essentials.some((e) => e.paise > 0) ? (
            <Button label="Add asset" variant="secondary" onPress={onAddAsset} fullWidth />
          ) : null}
          <Card flush>
            <LedgerRow
              label="Money in"
              value={<Money paise={numbers.totals.incomePaise} kind="income" />}
              ruled
              onPress={() => onOpenMoney('income', month)}
              accessibilityLabel={`Money in, ${spokenINR(numbers.totals.incomePaise)}`}
            />
            <LedgerRow
              label="Money out"
              value={<Money paise={numbers.totals.outgoPaise} kind="expense" />}
              ruled
              onPress={() => onOpenMoney('out', month)}
              accessibilityLabel={`Money out, ${spokenINR(-numbers.totals.outgoPaise)}`}
            />
            <LedgerRow
              label="Left over"
              value={<Money paise={numbers.totals.netPaise} kind="net" variant="heading" />}
              total
              inset
            />
          </Card>
          {owes ? <Button label="Liabilities" variant="ghost" onPress={onOpenLiabilities} /> : null}
        </>
      ) : (
        <Loading />
      )}

      {/* Runway is always as of today, so it has no place on a past month. */}
      {isCurrent && runway ? (
        <RunwaySummary runway={runway} today={today} onPress={onOpenRunway} />
      ) : null}

      {isCurrent ? <PendingEntries onOpen={onOpenEntry} /> : null}

      {isCurrent && backupDue ? (
        <Highlight
          icon={Download}
          label="Time to back up your data"
          detail={lastExport ? `Last export: ${formatDay(lastExport, today)}` : 'Not exported yet'}
          onPress={onOpenBackup}
        />
      ) : null}
    </Screen>
  );
}

function RunwaySummary({
  runway,
  today,
  onPress,
}: {
  runway: Runway;
  today: DateString;
  onPress: () => void;
}) {
  const { colors, spacing } = useTheme();

  if (runway.status === 'no-snapshot') {
    return (
      <Highlight
        icon={Wallet}
        label="Enter your cash and bank balance"
        detail="To see how long your money lasts"
        onPress={onPress}
      />
    );
  }

  const answer = describeRunway(runway.essential, 'on essentials alone');
  const detail =
    runway.essential.status === 'lasts'
      ? `${answer.detail}, from ${formatINR(runway.cashPaise)} in cash and bank`
      : answer.detail;

  return (
    <View style={{ gap: spacing.md }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${answer.lead}: ${answer.value}. ${detail.replace(formatINR(runway.cashPaise), spokenINR(runway.cashPaise))}`}
        style={({ pressed }) => ({
          gap: spacing.sm,
          backgroundColor: pressed ? colors.accentSoft : 'transparent',
        })}
      >
        <Text color="textMuted">{answer.lead}</Text>
        {/* A projection, so it is written in pencil. */}
        <Text variant="title" color="pencil">
          {answer.value}
        </Text>
        <Text variant="caption" color="textMuted">
          {detail}
        </Text>
      </Pressable>
      {runway.isStale || runway.essential.status === 'out-of-cash' ? (
        <Highlight
          icon={RefreshCw}
          label="Update your balance"
          detail={`You last entered it on ${formatDay(runway.snapshotDate, today)}`}
          onPress={onPress}
        />
      ) : null}
    </View>
  );
}
