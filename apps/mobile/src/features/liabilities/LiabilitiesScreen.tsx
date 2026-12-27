/** Loans and EMIs: what's left on each and what they take a month (plan 5.6, section 10). */
import { monthlyLiabilityOutgo } from '@asset-manager/core';
import { Landmark, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { getWrites, useLiabilities, useLiabilityPayments } from '@/db';
import { LogForm, savedText } from '@/features/entries';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  AmountForm,
  Button,
  Card,
  EmptyState,
  ListRow,
  Money,
  Screen,
  SectionHeader,
  Sheet,
  Text,
  useToast,
  Loading,
  useAction,
} from '@/ui';

import { summarise, termsText } from './model';

export interface LiabilitiesScreenProps {
  onAdd: () => void;
  onEdit: (id: string) => void;
}

type Open = { id: string; what: 'payment' | 'balance' };

export function LiabilitiesScreen({ onAdd, onEdit }: LiabilitiesScreenProps) {
  const { colors, spacing } = useTheme();
  const today = useToday();
  const toast = useToast();
  const loans = useLiabilities();
  const entries = useLiabilityPayments();
  const [open, setOpen] = useState<Open | null>(null);
  const run = useAction();

  const summaries = useMemo(
    () => loans && entries && summarise(loans, entries, today),
    [loans, entries, today],
  );

  if (!loans || !entries || !summaries) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  const active = summaries.filter((s) => s.finished === null);
  const finished = summaries.filter((s) => s.finished !== null);
  const chosen = open && summaries.find((s) => s.loan.id === open.id);
  const close = () => setOpen(null);

  const paidOff = ({ id, balancePaise, balanceAsOf }: (typeof loans)[number]) =>
    void run(async () => {
      await getWrites().update('liabilities', id, { balancePaise: 0, balanceAsOf: today });
      toast.show({
        message: 'Marked as paid off',
        actionLabel: 'Undo',
        onAction: () =>
          void run(() => getWrites().update('liabilities', id, { balancePaise, balanceAsOf })),
      });
    });

  return (
    <Screen contentContainerStyle={{ gap: spacing.lg }}>
      {summaries.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No loans or EMIs"
          message="Add what you pay every month on a loan, so your runway counts it."
          actionLabel="Add loan"
          onAction={onAdd}
        />
      ) : (
        <>
          <View accessible style={{ gap: spacing.xs }}>
            <Text color="textMuted">Loan payments each month</Text>
            <Money paise={monthlyLiabilityOutgo(loans, today)} variant="display" />
          </View>

          {active.map(({ loan, balancePaise, mayBePaidOff }) => (
            <Card key={loan.id} flush>
              <ListRow
                title={loan.name}
                subtitle={termsText(loan)}
                trailing={<Money paise={balancePaise} estimate />}
                onPress={() => onEdit(loan.id)}
                chevron
              />
              {mayBePaidOff ? (
                <View style={{ gap: spacing.sm, padding: spacing.lg, paddingTop: 0 }}>
                  <Text color="textMuted">
                    Your payments add up to the balance you entered, but part of them was interest.
                    Is it paid off? If not, correct the balance from your loan statement.
                  </Text>
                  <Button
                    label="Mark as paid off"
                    accessibilityHint={loan.name}
                    variant="secondary"
                    onPress={() => paidOff(loan)}
                  />
                </View>
              ) : null}
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: spacing.sm,
                  padding: spacing.lg,
                  paddingTop: 0,
                }}
              >
                <Button
                  label="Log payment"
                  accessibilityHint={loan.name}
                  onPress={() => setOpen({ id: loan.id, what: 'payment' })}
                />
                <Button
                  label="Correct balance"
                  accessibilityHint={loan.name}
                  variant="secondary"
                  onPress={() => setOpen({ id: loan.id, what: 'balance' })}
                />
              </View>
            </Card>
          ))}

          {active.length > 0 ? (
            <Text variant="caption" color="textMuted">
              Balances are approximate, because part of each payment is interest. Correct them from
              your loan statement now and then.
            </Text>
          ) : null}

          <Button label="Add loan" icon={Plus} variant="secondary" onPress={onAdd} fullWidth />

          {finished.length > 0 ? (
            <View>
              <SectionHeader title="Finished" />
              <Card flush>
                {finished.map(({ loan, finished: why }, i) => (
                  <View
                    key={loan.id}
                    style={{
                      borderBottomWidth: i < finished.length - 1 ? 1 : 0,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <ListRow
                      title={loan.name}
                      subtitle={why ?? undefined}
                      onPress={() => onEdit(loan.id)}
                      chevron
                    />
                    {why === 'Paid off' ? (
                      <View style={{ padding: spacing.lg, paddingTop: 0 }}>
                        <Button
                          label="Correct balance"
                          accessibilityHint={loan.name}
                          variant="secondary"
                          onPress={() => setOpen({ id: loan.id, what: 'balance' })}
                        />
                      </View>
                    ) : null}
                  </View>
                ))}
              </Card>
            </View>
          ) : null}
        </>
      )}

      <Sheet
        visible={open !== null}
        onClose={close}
        title={open?.what === 'balance' ? 'Balance left today' : 'Payment'}
      >
        {open && chosen ? (
          open.what === 'payment' ? (
            <LogForm
              kind="liability_payment"
              targetId={chosen.loan.id}
              initialPaise={chosen.loan.monthlyPaymentPaise}
              saveLabel="Save payment"
              savedMessage={(date) => savedText('Payment', chosen.loan.balanceAsOf, date, today)}
              onSaved={close}
            />
          ) : (
            <AmountForm
              initialPaise={chosen.balancePaise}
              saveLabel="Save balance"
              onSave={async (balancePaise) => {
                await getWrites().update('liabilities', chosen.loan.id, {
                  balancePaise,
                  balanceAsOf: today,
                });
                close();
                toast.show({ message: 'Balance saved' });
              }}
            />
          )
        ) : null}
      </Sheet>
    </Screen>
  );
}
