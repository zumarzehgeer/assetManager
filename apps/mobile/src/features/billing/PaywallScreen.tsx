/** What Pro adds, the plans as Google Play prices them, and a way to get back a purchase. */
import { PLAY_SUBSCRIPTIONS_URL } from '@asset-manager/contracts';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { useTheme } from '@/theme';
import { Button, Card, Loading, Screen, Text, useToast } from '@/ui';

import { useBilling } from './billing';
import { dateText, FREE_ASSET_LIMIT } from './pro';
import type { Plan } from './store';

const BENEFITS = ['As many assets as you have', 'Yield, payback and a ranking for each asset'];

const FAILURES = {
  plans: 'Could not load the plans. Check your connection and try again.',
  buy: 'The purchase did not go through. Try again, or restore purchases.',
  restore: 'Could not restore purchases. Check your connection and try again.',
} as const;

/** The year first: it is the better price. */
const ORDER = { yearly: 0, monthly: 1 } as const;

const PERIOD = { yearly: 'Yearly', monthly: 'Monthly' } as const;
const PER = { yearly: 'a year', monthly: 'a month' } as const;

/** Google decides who still gets a trial, so it is promised to new subscribers only. */
const planNote = (plan: Plan) =>
  plan.trialDays
    ? `${plan.trialDays}-day free trial for new subscribers, then ${plan.price} ${PER[plan.period]}`
    : `${plan.price} ${PER[plan.period]}`;

export function PaywallScreen({ onClose }: { onClose: () => void }) {
  const billing = useBilling();
  const { spacing } = useTheme();
  const toast = useToast();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [failure, setFailure] = useState<keyof typeof FAILURES | null>(null);
  /** Paid, but the money hasn't arrived yet. */
  const [pending, setPending] = useState(false);
  /** What is under way: a plan's ID, or `restore`. */
  const [busy, setBusy] = useState<string | null>(null);
  const { available, subscribed, ready, state, plans: fetchPlans } = billing;
  const needPlans = available && ready && !subscribed && plans === null && failure !== 'plans';

  useEffect(() => {
    if (!needPlans) return;
    fetchPlans().then(setPlans, () => setFailure('plans'));
  }, [needPlans, fetchPlans]);

  if (!available) {
    return (
      <Screen>
        <Text variant="heading">Pro is not part of this version</Text>
        <Text color="textMuted">Everything in this version of the app is open to you.</Text>
        <Button label="Close" onPress={onClose} fullWidth />
      </Screen>
    );
  }

  const attempt = async (id: string, kind: 'buy' | 'restore', work: () => Promise<void>) => {
    setBusy(id);
    setFailure(null);
    setPending(false);
    try {
      await work();
    } catch {
      setFailure(kind);
    } finally {
      setBusy(null);
    }
  };

  const buy = (plan: Plan) =>
    attempt(plan.id, 'buy', async () => {
      const result = await billing.buy(plan.id);
      if (result.done) toast.show({ message: 'Welcome to Pro' });
      else setPending(result.pending);
    });

  const restore = () =>
    attempt('restore', 'restore', async () => {
      const found = await billing.restore();
      toast.show({ message: found.active ? 'Pro restored' : 'No purchases to restore' });
    });

  const shown = (plans ?? []).slice().sort((a, b) => ORDER[a.period] - ORDER[b.period]);

  return (
    <Screen contentContainerStyle={{ gap: spacing.lg }}>
      <Text variant="title">Asset Manager Pro</Text>
      <Card>
        <View style={{ gap: spacing.sm }}>
          {BENEFITS.map((line) => (
            <Text key={line}>{line}</Text>
          ))}
        </View>
      </Card>
      <Text color="textMuted">
        Your data is never locked. If Pro ends, you keep every asset and every total. You just can't
        add more than {FREE_ASSET_LIMIT} assets or open the Pro views.
      </Text>

      {subscribed ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="heading">You have Pro</Text>
          <Text color="textMuted">
            {state.trial ? 'You are in the free trial. ' : ''}
            {state.expiresAt === null
              ? ''
              : state.renews
                ? `Renews on ${dateText(state.expiresAt)}.`
                : `Ends on ${dateText(state.expiresAt)}.`}
          </Text>
          <Button
            label="Manage in Google Play"
            variant="secondary"
            onPress={() => void Linking.openURL(PLAY_SUBSCRIPTIONS_URL)}
            fullWidth
          />
        </View>
      ) : plans === null && failure !== 'plans' ? (
        <Loading />
      ) : (
        <View style={{ gap: spacing.md }}>
          {shown.map((plan) => (
            <View key={plan.id} style={{ gap: spacing.xs }}>
              <Button
                label={`${PERIOD[plan.period]}, ${plan.price}`}
                accessibilityHint={planNote(plan)}
                variant={plan.period === 'yearly' ? 'primary' : 'secondary'}
                onPress={() => void buy(plan)}
                loading={busy === plan.id}
                disabled={busy !== null}
                fullWidth
              />
              <Text variant="caption" color="textMuted">
                {planNote(plan)}
              </Text>
            </View>
          ))}
          {plans?.length === 0 ? (
            <Text color="textMuted">Pro is not on sale right now. Try again later.</Text>
          ) : null}
        </View>
      )}

      {pending && !subscribed ? (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite">
          Your payment is still going through. Pro opens by itself once it does, so there is no need
          to pay again.
        </Text>
      ) : null}

      {failure ? (
        <View style={{ gap: spacing.sm }}>
          <Text color="negative" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {FAILURES[failure]}
          </Text>
          {failure === 'plans' ? (
            <Button label="Try again" variant="ghost" onPress={() => setFailure(null)} />
          ) : null}
        </View>
      ) : null}

      <Button
        label="Restore purchases"
        variant="ghost"
        onPress={() => void restore()}
        loading={busy === 'restore'}
        disabled={busy !== null}
      />
      <Text variant="caption" color="textMuted">
        Billed by Google Play. Cancel any time in Google Play.
      </Text>
    </Screen>
  );
}
