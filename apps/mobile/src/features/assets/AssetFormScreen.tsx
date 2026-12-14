/** Add an asset, or change one. A new one can record its purchase as spending too (F19). */
import { ASSET_TYPES, type AssetRecord } from '@asset-manager/contracts';
import {
  ASSET_PURCHASES_CATEGORY_ID,
  formatDay,
  formatINR,
  parseAmount,
} from '@asset-manager/core';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { getWrites, useAssets } from '@/db';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  Button,
  Chip,
  DateField,
  keypadText,
  SAVE_FAILED,
  Screen,
  Switch,
  Text,
  TextField,
  useAction,
  useToast,
  Loading,
} from '@/ui';

import { ASSET_TYPE_LABELS, type AssetType } from './model';

export interface AssetFormScreenProps {
  /** The asset being changed; leave out to add one. */
  id?: string;
  onDone: () => void;
}

type ExistingAsset = Pick<
  AssetRecord,
  'id' | 'name' | 'type' | 'currentValuePaise' | 'purchaseCostPaise' | 'acquiredOn'
>;

export function AssetFormScreen({ id, onDone }: AssetFormScreenProps) {
  const assets = useAssets();
  if (!assets) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  return <AssetForm existing={assets.find((a) => a.id === id)} onDone={onDone} />;
}

const BAD_AMOUNT = 'Type a number, like 250000';
const typed = (paise: number | null | undefined) => (paise == null ? '' : keypadText(paise));

function AssetForm({ existing, onDone }: { existing?: ExistingAsset; onDone: () => void }) {
  const { spacing } = useTheme();
  const today = useToday();
  const toast = useToast();
  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState<AssetType>(existing?.type ?? 'property');
  const [value, setValue] = useState(() => typed(existing?.currentValuePaise));
  const [cost, setCost] = useState(() => typed(existing?.purchaseCostPaise));
  const [dated, setDated] = useState(existing?.acquiredOn != null);
  const [acquiredOn, setAcquiredOn] = useState(existing?.acquiredOn ?? today);
  const [record, setRecord] = useState(false);
  const [checked, setChecked] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Set once the asset is in, so a retry after a failed purchase entry doesn't add it twice. */
  const created = useRef<string | null>(null);
  const run = useAction({ once: true, onError: () => setFailed(true) });

  const valuePaise = parseAmount(value);
  const costPaise = parseAmount(cost);
  const canRecord = !existing && typeof costPaise === 'number' && costPaise > 0;
  const purchaseDate = dated ? acquiredOn : today;

  const save = () => {
    setChecked(true);
    setFailed(false);
    const trimmed = name.trim();
    if (!trimmed || valuePaise === undefined || costPaise === undefined) return;

    void run(async () => {
      const fields = {
        name: trimmed,
        type,
        currentValuePaise: valuePaise,
        purchaseCostPaise: costPaise,
        acquiredOn: dated ? acquiredOn : null,
      };
      const known = existing?.id ?? created.current;
      if (known) await getWrites().update('assets', known, fields);
      else {
        created.current = await getWrites().create('assets', {
          ...fields,
          isActive: true,
          note: null,
        });
      }
      if (canRecord && record) {
        await getWrites().create('entries', {
          kind: 'expense',
          amountPaise: costPaise,
          date: purchaseDate,
          status: 'confirmed',
          categoryId: ASSET_PURCHASES_CATEGORY_ID,
          assetId: null,
          liabilityId: null,
          recurringRuleId: null,
          note: trimmed,
        });
      }
      onDone();
      toast.show({ message: 'Asset saved' });
    });
  };

  return (
    <Screen contentContainerStyle={{ gap: spacing.lg }} keyboardShouldPersistTaps="handled">
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Room on rent, Acme retainer"
        maxLength={80}
        error={checked && !name.trim() ? 'Give it a name.' : undefined}
      />
      <View style={{ gap: spacing.sm }}>
        <Text variant="label" color="textMuted">
          Type
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {ASSET_TYPES.map((option) => (
            <Chip
              key={option}
              label={ASSET_TYPE_LABELS[option]}
              selected={type === option}
              onPress={() => setType(option)}
            />
          ))}
        </View>
      </View>
      <TextField
        label="Worth now, in rupees (optional)"
        value={value}
        onChangeText={setValue}
        keyboardType="decimal-pad"
        hint="Used for the yield"
        error={checked && valuePaise === undefined ? BAD_AMOUNT : undefined}
      />
      <TextField
        label="Bought for, in rupees (optional)"
        value={cost}
        onChangeText={setCost}
        keyboardType="decimal-pad"
        hint="Used to show when it has paid for itself"
        error={checked && costPaise === undefined ? BAD_AMOUNT : undefined}
      />
      <Switch label="I know when I got it" value={dated} onValueChange={setDated} />
      {dated ? <DateField value={acquiredOn} today={today} onChange={setAcquiredOn} /> : null}
      {canRecord ? (
        <Switch
          label={`Also record the ${formatINR(costPaise)} purchase as spending`}
          description={`Dated ${formatDay(purchaseDate, today)}, under Asset purchases`}
          value={record}
          onValueChange={setRecord}
        />
      ) : null}
      {failed ? (
        <Text color="negative" accessibilityRole="alert">
          {SAVE_FAILED}
        </Text>
      ) : null}
      <Button label="Save asset" onPress={save} fullWidth />
    </Screen>
  );
}
