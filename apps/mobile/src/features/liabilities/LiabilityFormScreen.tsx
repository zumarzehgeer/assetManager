/** Add a loan or EMI, or change one. Its balance is corrected on the Liabilities screen. */
import type { LiabilityRecord } from '@asset-manager/contracts';
import { lastDayOfMonth, monthOf, parseAmount } from '@asset-manager/core';
import { useState } from 'react';

import { getWrites, useHasEntries, useLiabilities } from '@/db';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  AmountField,
  Button,
  ConfirmDialog,
  DeletedScreen,
  keypadText,
  MonthField,
  SAVE_FAILED,
  Screen,
  Switch,
  Text,
  TextField,
  useAction,
  useToast,
  Loading,
} from '@/ui';

export interface LiabilityFormScreenProps {
  /** The loan being changed; leave out to add one. */
  id?: string;
  onDone: () => void;
}

type ExistingLoan = Pick<
  LiabilityRecord,
  'id' | 'name' | 'monthlyPaymentPaise' | 'endsOn' | 'isActive'
>;

export function LiabilityFormScreen({ id, onDone }: LiabilityFormScreenProps) {
  const loans = useLiabilities();
  if (!loans) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  const existing = loans.find((l) => l.id === id);
  // Never an empty "add" form in place of one that has gone (deleted a moment ago, or by sync).
  if (id && !existing) return <DeletedScreen what="loan" onBack={onDone} />;
  return <LoanForm existing={existing} onDone={onDone} />;
}

function LoanForm({ existing, onDone }: { existing?: ExistingLoan; onDone: () => void }) {
  const { spacing } = useTheme();
  const today = useToday();
  const toast = useToast();
  const [name, setName] = useState(existing?.name ?? '');
  const [monthly, setMonthly] = useState(() =>
    existing ? keypadText(existing.monthlyPaymentPaise) : '',
  );
  const [balance, setBalance] = useState('');
  const [ends, setEnds] = useState(existing?.endsOn != null);
  const [endMonth, setEndMonth] = useState(() => monthOf(existing?.endsOn ?? today));
  const [active, setActive] = useState(existing?.isActive ?? true);
  const [checked, setChecked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const run = useAction({ once: true, onError: () => setFailed(true) });
  const paid = useHasEntries('liabilityId', existing?.id ?? '');

  const monthlyPaise = parseAmount(monthly);
  const balancePaise = parseAmount(balance);
  const badName = !name.trim();
  const badMonthly = !monthlyPaise;
  const badBalance = !existing && (balancePaise === null || balancePaise === undefined);

  const save = () => {
    setChecked(true);
    setFailed(false);
    if (badName || !monthlyPaise || badBalance) return;

    void run(async () => {
      // A day already stored is kept unless you pick another month.
      const endsOn = !ends
        ? null
        : existing?.endsOn && monthOf(existing.endsOn) === endMonth
          ? existing.endsOn
          : lastDayOfMonth(endMonth);
      const fields = {
        name: name.trim(),
        monthlyPaymentPaise: monthlyPaise,
        endsOn,
        isActive: active,
      };
      if (existing) await getWrites().update('liabilities', existing.id, fields);
      else {
        await getWrites().create('liabilities', {
          ...fields,
          balancePaise: balancePaise ?? 0,
          balanceAsOf: today,
        });
      }
      onDone();
      toast.show({ message: 'Loan saved' });
    });
  };

  return (
    <Screen contentContainerStyle={{ gap: spacing.lg }} keyboardShouldPersistTaps="handled">
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Bike loan, phone EMI"
        maxLength={80}
        error={checked && badName ? 'Give it a name.' : undefined}
      />
      <AmountField
        label="Payment each month, in rupees"
        value={monthly}
        onChangeText={setMonthly}
        error={checked && badMonthly ? 'Type a number above zero, like 4500' : undefined}
      />
      {existing ? null : (
        <AmountField
          label="Balance left today, in rupees"
          value={balance}
          onChangeText={setBalance}
          hint="From your loan statement; a rough figure is fine"
          error={checked && badBalance ? 'Type a number, like 90000' : undefined}
        />
      )}
      <Switch label="I know the last payment month" value={ends} onValueChange={setEnds} />
      {ends ? <MonthField value={endMonth} onChange={setEndMonth} /> : null}
      {existing ? (
        <Switch
          label="Still paying it"
          description="Turn off to stop counting it each month"
          value={active}
          onValueChange={setActive}
        />
      ) : null}
      {failed ? (
        <Text color="negative" accessibilityRole="alert">
          {SAVE_FAILED}
        </Text>
      ) : null}
      <Button label="Save loan" onPress={save} fullWidth />
      {/* Deleting would leave its payments pointing at nothing. */}
      {existing && paid === false ? (
        <Button
          label="Delete loan"
          variant="destructive"
          onPress={() => setConfirming(true)}
          fullWidth
        />
      ) : null}
      {existing ? (
        <ConfirmDialog
          visible={confirming}
          title="Delete this loan?"
          message="It has no payments, so nothing else changes."
          confirmLabel="Delete"
          destructive
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            void run(async () => {
              await getWrites().remove('liabilities', existing.id);
              onDone();
              toast.show({ message: 'Loan deleted' });
            });
          }}
        />
      ) : null}
    </Screen>
  );
}
