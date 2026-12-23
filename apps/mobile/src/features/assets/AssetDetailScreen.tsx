/** One asset: what it earns, whether it has paid for itself, and each month (plan section 10). */
import {
  annualYield,
  formatDay,
  payback,
  rankAssets,
  rankingStart,
  type Entry,
} from '@asset-manager/core';
import {
  Archive,
  ArchiveRestore,
  EllipsisVertical,
  FileQuestion,
  Pencil,
  Trash2,
} from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import {
  getWrites,
  useAssetEntries,
  useAssetMonthlyNets,
  useAssets,
  useEntriesSince,
  useHasEntries,
} from '@/db';
import { kindLabel, LogForm, moneyKind, STATUS_LABELS } from '@/features/entries';
import { UpgradeCard, usePro } from '@/features/billing';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  BarCompare,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  IconButton,
  LedgerRow,
  ListRow,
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

/** How many entries show before "Show all". */
const SHOWN_AT_FIRST = 10;

export interface AssetDetailScreenProps {
  onOpenEntry: (id: string) => void;
  id: string;
  onEdit: (id: string) => void;
  /** Leave the screen: there's nothing to show any more. */
  onGone: () => void;
  /** Show what Pro adds. */
  onUpgrade: () => void;
}

type Adding = 'income' | 'asset_cost';

export function AssetDetailScreen({
  id,
  onEdit,
  onGone,
  onOpenEntry,
  onUpgrade,
}: AssetDetailScreenProps) {
  const { spacing } = useTheme();
  const pro = usePro();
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
  const [menu, setMenu] = useState(false);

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
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text variant="title">{asset.name}</Text>
              <Text color="textMuted">
                {ASSET_TYPE_LABELS[asset.type]}
                {asset.isActive ? '' : ', inactive'}
              </Text>
            </View>
            <IconButton
              icon={EllipsisVertical}
              label="Asset options"
              onPress={() => setMenu(true)}
            />
          </View>
          {menu ? (
            <Sheet visible onClose={() => setMenu(false)} title={asset.name}>
              <View>
                <ListRow
                  icon={Pencil}
                  title="Edit asset"
                  accessibilityLabel="Edit asset"
                  onPress={() => {
                    setMenu(false);
                    onEdit(id);
                  }}
                />
                <ListRow
                  icon={asset.isActive ? Archive : ArchiveRestore}
                  title={asset.isActive ? 'Mark inactive' : 'Mark active'}
                  subtitle={
                    asset.isActive ? 'Keeps its history, but takes no new entries' : undefined
                  }
                  subtitleLines={2}
                  accessibilityLabel={asset.isActive ? 'Mark inactive' : 'Mark active'}
                  onPress={() => {
                    setMenu(false);
                    void run(() => getWrites().update('assets', id, { isActive: !asset.isActive }));
                  }}
                />
                {/* Deleting would leave its entries pointing at nothing. */}
                {hasEntries === false ? (
                  <ListRow
                    icon={Trash2}
                    title="Delete asset"
                    accessibilityLabel="Delete asset"
                    onPress={() => {
                      setMenu(false);
                      setConfirming(true);
                    }}
                  />
                ) : null}
              </View>
            </Sheet>
          ) : null}

          <Card flush>
            <LedgerRow
              label="This month"
              value={<Money paise={ranked.thisMonthNetPaise} kind="net" />}
              ruled
            />
            <LedgerRow
              label="Last 12 full months"
              value={<Money paise={ranked.yearNetPaise} kind="net" />}
              ruled={pro || asset.currentValuePaise !== null}
            />
            {pro ? (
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
            ) : null}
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

          {pro ? null : (
            <UpgradeCard
              title="Yield and payback are in Pro"
              message="See what this asset earns as a share of its value, and whether it has paid for itself."
              onUpgrade={onUpgrade}
            />
          )}

          {pro && back && paybackText ? (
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

          <AssetEntries id={id} onOpen={onOpenEntry} />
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

/** What the figures above are made of, so any one of them can be opened and fixed. */
function AssetEntries({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const { spacing } = useTheme();
  const today = useToday();
  const entries = useAssetEntries(id);
  const [all, setAll] = useState(false);
  if (!entries || entries.length === 0) return null;

  const shown = all ? entries : entries.slice(0, SHOWN_AT_FIRST);
  const about = (e: Entry & { note: string | null }) =>
    [STATUS_LABELS[e.status], kindLabel(e.kind), e.note].filter(Boolean).join(': ');

  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title="Entries" />
      <Card flush>
        {shown.map((e, i) => (
          <ListRow
            key={e.id}
            title={formatDay(e.date, today)}
            subtitle={about(e)}
            trailing={
              // Not money in or out until confirmed, so no sign or colour.
              <Money
                paise={e.amountPaise}
                kind={STATUS_LABELS[e.status] ? 'plain' : moneyKind(e.kind)}
              />
            }
            onPress={() => onOpen(e.id)}
            divider={i < shown.length - 1}
          />
        ))}
      </Card>
      {shown.length < entries.length ? (
        <Button
          label={`Show all ${entries.length} entries`}
          variant="ghost"
          onPress={() => setAll(true)}
        />
      ) : null}
    </View>
  );
}
