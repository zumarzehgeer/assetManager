/** One asset: what it earns, whether it has paid for itself, and each month (plan section 10). */
import { annualYield, payback, rankAssets, rankingStart } from '@asset-manager/core';
import { FileQuestion } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { getWrites, useAssetMonthlyNets, useAssets, useEntriesSince, useHasEntries } from '@/db';
import { LogForm } from '@/features/entries';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  BarCompare,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  LedgerRow,
  Money,
  ProgressBar,
  Screen,
  SectionHeader,
  Sheet,
  Text,
  useAction,
  useToast,
  Loading,
} from '@/ui';

import { ASSET_TYPE_LABELS, describePayback, monthlyRows, yieldText } from './model';

export interface AssetDetailScreenProps {
  id: string;
  onEdit: (id: string) => void;
  /** Leave the screen: there's nothing to show any more. */
  onGone: () => void;
}

type Adding = 'income' | 'asset_cost';

export function AssetDetailScreen({ id, onEdit, onGone }: AssetDetailScreenProps) {
  const { spacing } = useTheme();
  const today = useToday();
  const assets = useAssets();
  // Covers the chart's months as well.
  const entries = useEntriesSince(rankingStart(today));
  const nets = useAssetMonthlyNets();
  const hasEntries = useHasEntries('assetId', id);
  const run = useAction();
  const toast = useToast();
  const [adding, setAdding] = useState<Adding | null>(null);
  const [confirming, setConfirming] = useState(false);

  const asset = assets?.find((a) => a.id === id);
  if (assets && !asset) {
    return (
      <Screen>
        <EmptyState
          icon={FileQuestion}
          title="This asset was deleted"
          actionLabel="Go back"
          onAction={onGone}
        />
      </Screen>
    );
  }

  const ready = asset && entries && nets;
  const own = (ready && nets.get(id)) || new Map<string, number>();
  const ranked = ready ? rankAssets([asset], entries, today)[0] : undefined;
  const back = ready ? payback(asset, own, today) : null;
  const rows = ready ? monthlyRows(entries, id, today) : [];
  const paybackText = back && describePayback(back);

  return (
    <Screen contentContainerStyle={{ gap: spacing.lg }}>
      {ready && ranked ? (
        <>
          <View style={{ gap: spacing.xs }}>
            <Text variant="title">{asset.name}</Text>
            <Text color="textMuted">
              {ASSET_TYPE_LABELS[asset.type]}
              {asset.isActive ? '' : ', inactive'}
            </Text>
          </View>

          <Card flush>
            <LedgerRow
              label="This month"
              value={<Money paise={ranked.thisMonthNetPaise} kind="net" />}
              ruled
            />
            <LedgerRow
              label="Last 12 full months"
              value={<Money paise={ranked.yearNetPaise} kind="net" />}
              ruled
            />
            <LedgerRow
              label="Yield"
              note={
                asset.currentValuePaise === null
                  ? "A year's earnings as a share of its value. Add its current value to see it."
                  : "A year's earnings, after costs, as a share of what it's worth now."
              }
              value={<Text>{yieldText(annualYield(asset, own, today))}</Text>}
              ruled={asset.currentValuePaise !== null}
            />
            {asset.currentValuePaise === null ? null : (
              <LedgerRow label="Worth now" value={<Money paise={asset.currentValuePaise} />} />
            )}
          </Card>

          {asset.isActive ? (
            <>
              <Button label="Add income" onPress={() => setAdding('income')} fullWidth />
              <Button
                label="Add a cost"
                variant="secondary"
                onPress={() => setAdding('asset_cost')}
                fullWidth
              />
            </>
          ) : null}

          {back && paybackText ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Paying for itself" />
              <Text variant="heading">{paybackText.headline}</Text>
              <ProgressBar progress={back.progress} label="Paid back" />
              {paybackText.detail ? (
                <Text color={back.status === 'paying-back' ? 'pencil' : 'textMuted'}>
                  {paybackText.detail}
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Month by month" />
            {rows.length > 0 ? (
              <BarCompare
                series={[
                  { name: 'Income', tone: 'positive', flow: 'in' },
                  { name: 'Cost', tone: 'negative', flow: 'out' },
                ]}
                rows={rows}
              />
            ) : (
              <Text color="textMuted">Add income or a cost to see each month here.</Text>
            )}
          </View>

          <Button label="Edit asset" variant="secondary" onPress={() => onEdit(id)} fullWidth />
          <Button
            label={asset.isActive ? 'Mark inactive' : 'Mark active'}
            variant="secondary"
            onPress={() =>
              void run(() => getWrites().update('assets', id, { isActive: !asset.isActive }))
            }
            fullWidth
          />
          {asset.isActive ? (
            <Text variant="caption" color="textMuted">
              An inactive asset keeps its history but is no longer offered for new entries.
            </Text>
          ) : null}
          {/* Deleting would leave its entries pointing at nothing. */}
          {hasEntries === false ? (
            <Button
              label="Delete asset"
              variant="destructive"
              onPress={() => setConfirming(true)}
              fullWidth
            />
          ) : null}
        </>
      ) : (
        <Loading />
      )}

      <Sheet
        visible={adding !== null}
        onClose={() => setAdding(null)}
        title={adding === 'asset_cost' ? 'Cost' : 'Income'}
      >
        {adding ? (
          <LogForm
            kind={adding}
            targetId={id}
            saveLabel={adding === 'income' ? 'Save income' : 'Save cost'}
            savedMessage={() => (adding === 'income' ? 'Income saved' : 'Cost saved')}
            onSaved={() => setAdding(null)}
          />
        ) : null}
      </Sheet>

      <ConfirmDialog
        visible={confirming}
        title="Delete this asset?"
        message="It has no entries, so nothing else changes."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void run(async () => {
            await getWrites().remove('assets', id);
            onGone();
            // Also replaces any "Undo" still on screen, which could point an entry here.
            toast.show({ message: 'Asset deleted' });
          });
        }}
      />
    </Screen>
  );
}
