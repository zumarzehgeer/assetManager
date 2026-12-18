/** Every asset, the best earner of the last 12 months first (plan section 10). */
import { annualYield, formatINR, rankAssets, rankingStart, spokenINR } from '@asset-manager/core';
import { Plus, Wallet } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';

import { useAssetMonthlyNets, useAssets, useEntriesSince } from '@/db';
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
}

export function AssetsScreen({ onAdd, onOpen }: AssetsScreenProps) {
  const today = useToday();
  const assets = useAssets();
  const entries = useEntriesSince(rankingStart(today));
  const nets = useAssetMonthlyNets();

  const ranked = useMemo(
    () => assets && entries && rankAssets(assets, entries, today),
    [assets, entries, today],
  );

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
        Ranked by what each earned over the last 12 full months, after its costs.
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
                return (
                  <ListRow
                    key={asset.id}
                    title={asset.name}
                    subtitle={`${ASSET_TYPE_LABELS[asset.type]}, ${earned.toLowerCase()}. This month ${formatINR(thisMonthNetPaise, { sign: 'always' })}`}
                    subtitleLines={2}
                    accessibilityLabel={`${asset.name}, ${ASSET_TYPE_LABELS[asset.type]}, ${earned.toLowerCase()}. Last 12 months ${spokenINR(yearNetPaise)}, this month ${spokenINR(thisMonthNetPaise)}`}
                    trailing={<Money paise={yearNetPaise} kind="net" />}
                    onPress={() => onOpen(asset.id)}
                    divider={i < rows.length - 1}
                  />
                );
              })}
            </Card>
          </View>
        ),
      )}
      <Button label="Add asset" icon={Plus} variant="secondary" onPress={onAdd} fullWidth />
    </Screen>
  );
}
