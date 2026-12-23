/** Every asset, the best earner of the last 12 months first (plan section 10). */
import { annualYield, formatINR, rankAssets, rankingStart, spokenINR } from '@asset-manager/core';
import { Plus, Wallet } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';

import { useAssetMonthlyNets, useAssets, useEntriesSince } from '@/db';
import { canAddAsset, FREE_ASSET_LIMIT, UpgradeCard, usePro } from '@/features/billing';
import { useToday } from '@/lib';
import {
  Button,
  Card,
  EmptyState,
  ListRow,
  Money,
  Screen,
  SectionHeader,
  Text,
  Loading,
} from '@/ui';

import { ASSET_TYPE_LABELS, yieldText } from './model';

export interface AssetsScreenProps {
  onAdd: () => void;
  onOpen: (id: string) => void;
  /** Show what Pro adds. */
  onUpgrade: () => void;
}

export function AssetsScreen({ onAdd, onOpen, onUpgrade }: AssetsScreenProps) {
  const today = useToday();
  const pro = usePro();
  const assets = useAssets();
  const entries = useEntriesSince(rankingStart(today));
  const nets = useAssetMonthlyNets();

  const ranked = useMemo(() => {
    if (!assets || !entries) return undefined;
    const all = rankAssets(assets, entries, today);
    // A ranking is a Pro view: without Pro the assets are simply listed by name.
    return pro ? all : all.sort((a, b) => a.asset.name.localeCompare(b.asset.name));
  }, [assets, entries, today, pro]);

  if (!ranked || !nets) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (ranked.length === 0) {
    return (
      <Screen>
        <EmptyState
          icon={Wallet}
          title="No assets yet"
          message="Add what earns you money (a rented room, a fixed deposit, a freelance client) to see which ones pay."
          actionLabel="Add asset"
          onAction={onAdd}
        />
      </Screen>
    );
  }

  const groups = [
    { title: null, rows: ranked.filter((r) => r.asset.isActive) },
    { title: 'Inactive', rows: ranked.filter((r) => !r.asset.isActive) },
  ];

  return (
    <Screen>
      <Text variant="caption" color="textMuted">
        {pro
          ? 'Ranked by what each earned over the last 12 full months, after its costs.'
          : 'What each asset earned this month, after its costs.'}
      </Text>
      {groups.map(({ title, rows }) =>
        rows.length === 0 ? null : (
          <View key={title ?? 'active'}>
            {title ? <SectionHeader title={title} /> : null}
            <Card flush>
              {rows.map(({ asset, yearNetPaise, thisMonthNetPaise }, i) => {
                const earned = yieldText(
                  annualYield(asset, nets.get(asset.id) ?? new Map(), today),
                );
                const about = pro ? `${earned.toLowerCase()}. ` : '';
                return (
                  <ListRow
                    key={asset.id}
                    title={asset.name}
                    subtitle={`${ASSET_TYPE_LABELS[asset.type]}, ${about}This month ${formatINR(thisMonthNetPaise, { sign: 'always' })}`}
                    subtitleLines={2}
                    accessibilityLabel={`${asset.name}, ${ASSET_TYPE_LABELS[asset.type]}, ${about}${pro ? `Last 12 months ${spokenINR(yearNetPaise)}, ` : ''}this month ${spokenINR(thisMonthNetPaise)}`}
                    trailing={<Money paise={pro ? yearNetPaise : thisMonthNetPaise} kind="net" />}
                    onPress={() => onOpen(asset.id)}
                    divider={i < rows.length - 1}
                  />
                );
              })}
            </Card>
          </View>
        ),
      )}
      {pro ? null : (
        <UpgradeCard
          title="See which asset pays most"
          message={`Free accounts track up to ${FREE_ASSET_LIMIT} assets. Pro has no limit, and shows each asset's yield, payback and rank.`}
          onUpgrade={onUpgrade}
        />
      )}
      {canAddAsset(ranked.length, pro) ? (
        <Button label="Add asset" icon={Plus} variant="secondary" onPress={onAdd} fullWidth />
      ) : null}
    </Screen>
  );
}
