/** How long your cash lasts, and how that is worked out (plan 5.4). */
import { formatDay, type DateString, type Runway } from '@asset-manager/core';
import { Gauge, RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  AmountForm,
  Button,
  Card,
  EmptyState,
  Highlight,
  LedgerRow,
  Loading,
  Money,
  Screen,
  SectionHeader,
  Sheet,
  Text,
  useToast,
} from '@/ui';

import { describeRunway } from './model';
import { saveBalance } from './saveBalance';
import { useRunway } from './useRunway';

export interface RunwayScreenProps {
  onSetUpEssentials: () => void;
}

export function RunwayScreen({ onSetUpEssentials }: RunwayScreenProps) {
  const { spacing } = useTheme();
  const today = useToday();
  const result = useRunway(today);
  const toast = useToast();
  const [entering, setEntering] = useState(false);
  const enter = () => setEntering(true);

  return (
    <Screen contentContainerStyle={{ gap: spacing.lg }}>
      {result === undefined ? (
        <Loading />
      ) : result.status === 'no-snapshot' ? (
        <EmptyState
          icon={Gauge}
          title="Enter your cash and bank balance"
          message="Add up what you have today. The app then works out how long it lasts."
          actionLabel="Enter balance"
          onAction={enter}
        />
      ) : (
        <Figures
          result={result}
          today={today}
          onUpdate={enter}
          onSetUpEssentials={onSetUpEssentials}
        />
      )}

      <Sheet visible={entering} onClose={() => setEntering(false)} title="Cash and bank today">
        {entering ? (
          <AmountForm
            saveLabel="Save balance"
            onSave={async (paise) => {
              await saveBalance(paise, today);
              setEntering(false);
              toast.show({ message: 'Balance saved' });
            }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function Figures({
  result,
  today,
  onUpdate,
  onSetUpEssentials,
}: {
  result: Extract<Runway, { status: 'ok' }>;
  today: DateString;
  onUpdate: () => void;
  onSetUpEssentials: () => void;
}) {
  const { spacing } = useTheme();
  const essential = describeRunway(result.essential, 'on essentials alone');
  const full = result.full && describeRunway(result.full, 'at your usual spending');
  const { essentialCostPaise, liabilityOutgoPaise, reliableIncomePaise, averageOutgoPaise } =
    result;
  // Not the figure's status: out of cash is reported even with no essentials set.
  const hasEssentials = essentialCostPaise > 0;

  return (
    <>
      <View accessible style={{ gap: spacing.xs }}>
        <Text color="textMuted">{essential.lead}</Text>
        <Text variant="title" color="pencil">
          {essential.value}
        </Text>
        <Text color="textMuted">{essential.detail}</Text>
      </View>
      {hasEssentials ? null : <Button label="Choose essentials" onPress={onSetUpEssentials} />}

      {result.isStale ? (
        <Highlight
          icon={RefreshCw}
          label="Update your balance"
          detail={`You last entered it on ${formatDay(result.snapshotDate, today)}`}
          onPress={onUpdate}
        />
      ) : null}

      <View>
        <SectionHeader title="Your cash" />
        <Card flush>
          <LedgerRow
            label="Balance you entered"
            note={formatDay(result.snapshotDate, today)}
            value={<Money paise={result.snapshotPaise} />}
            ruled
          />
          <LedgerRow
            label="Logged since then"
            value={<Money paise={result.sinceSnapshotPaise} kind="net" />}
            ruled
          />
          <LedgerRow
            label="Cash now"
            value={
              <Money
                paise={result.cashPaise}
                // "plain" drops the sign.
                kind={result.cashPaise < 0 ? 'net' : 'plain'}
                variant="heading"
              />
            }
            total
          />
        </Card>
      </View>
      <Button label="Update balance" variant="secondary" onPress={onUpdate} fullWidth />

      {hasEssentials ? (
        <View>
          <SectionHeader title="Each month, essentials only" />
          <Card flush>
            <LedgerRow label="Essentials" value={<Money paise={essentialCostPaise} />} ruled />
            {liabilityOutgoPaise > 0 ? (
              <LedgerRow
                label="Loan payments"
                value={<Money paise={liabilityOutgoPaise} />}
                ruled
              />
            ) : null}
            {reliableIncomePaise > 0 ? (
              <LedgerRow
                label="Minus reliable income"
                value={<Money paise={reliableIncomePaise} />}
                ruled
              />
            ) : null}
            <LedgerRow
              label="Needed from cash"
              value={<Money paise={result.essentialBurnPaise} variant="heading" />}
              total
            />
          </Card>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="At your usual spending" />
        {full && averageOutgoPaise !== null ? (
          <>
            <View accessible style={{ gap: spacing.xs }}>
              <Text variant="heading" color="pencil">
                {full.value}
              </Text>
              <Text color="textMuted">{full.detail}</Text>
            </View>
            <Card flush>
              <LedgerRow
                label="Average spending"
                note="Recent full months, without asset purchases"
                value={<Money paise={averageOutgoPaise} />}
                ruled={reliableIncomePaise > 0}
              />
              {reliableIncomePaise > 0 ? (
                <LedgerRow
                  label="Minus reliable income"
                  value={<Money paise={reliableIncomePaise} />}
                />
              ) : null}
            </Card>
          </>
        ) : (
          <Text color="textMuted">This appears after your first full month of entries.</Text>
        )}
      </View>
    </>
  );
}
