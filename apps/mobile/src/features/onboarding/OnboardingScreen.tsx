/**
 * First run (plan section 10): what you can't cut, what you have, then whether to lock the
 * app. All are optional.
 */
import { parseAmount, type Paise } from '@asset-manager/core';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';

import { getWrites, ONBOARDING_DONE, setSetting, useCategories } from '@/db';
import { canBeEssential } from '@/features/essentials';
import { PinSetup, useAppLock } from '@/features/lock';
import { saveBalance } from '@/features/runway';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import {
  AmountForm,
  Button,
  Card,
  keypadText,
  SAVE_FAILED,
  Screen,
  Switch,
  Text,
  TextField,
  useAction,
} from '@/ui';

import { categoryChanges, type Choice } from './model';

export interface OnboardingScreenProps {
  onDone: () => void;
}

export function OnboardingScreen({ onDone }: OnboardingScreenProps) {
  const { colors, spacing } = useTheme();
  const today = useToday();
  const categories = useCategories();
  const [step, setStep] = useState<'essentials' | 'balance' | 'lock'>('essentials');
  /** Null if you skipped it. */
  const [balance, setBalance] = useState<Paise | null>(null);
  const lock = useAppLock();
  /** Only what you've changed; the rest shows the category as it is. */
  const [choices, setChoices] = useState<ReadonlyMap<string, Choice>>(new Map());
  const [checked, setChecked] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = useAction({ once: true, onError: () => setFailed(true) });

  // The steps are one screen, so without this the phone's Back button would leave the app.
  useEffect(() => {
    if (step === 'essentials') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(step === 'lock' ? 'balance' : 'essentials');
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  const offered = (categories ?? []).filter(canBeEssential);
  const choiceFor = (c: (typeof offered)[number]): Choice =>
    choices.get(c.id) ?? {
      essential: c.isEssential,
      amount: c.monthlyBudgetPaise === null ? '' : keypadText(c.monthlyBudgetPaise),
    };
  const choose = (id: string, choice: Choice) => setChoices((all) => new Map(all).set(id, choice));
  const isBad = (choice: Choice) => choice.essential && parseAmount(choice.amount) === undefined;

  const toLock = (chosen: Paise | null) => {
    setBalance(chosen);
    setStep('lock');
  };

  /** Saves everything chosen. */
  const finish = async () => {
    for (const { id, changes } of categoryChanges(offered, choices)) {
      await getWrites().update('categories', id, changes);
    }
    if (balance !== null) await saveBalance(balance, today);
    await setSetting(ONBOARDING_DONE, 'yes');
    onDone();
  };

  const skipSetup = async () => {
    setFailed(false);
    await setSetting(ONBOARDING_DONE, 'yes');
    onDone();
  };

  const problem = failed ? (
    <Text color="negative" accessibilityRole="alert">
      {SAVE_FAILED}
    </Text>
  ) : null;

  if (step === 'lock') {
    return (
      <Screen
        key="lock"
        contentContainerStyle={{ gap: spacing.lg }}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="title">Lock the app?</Text>
        {lock.enabled ? (
          <Text color="textMuted">The app lock is on.</Text>
        ) : (
          <PinSetup onDone={() => void run(finish)} />
        )}
        {problem}
        <Button
          label={lock.enabled ? 'Finish' : 'Skip the lock'}
          variant="ghost"
          onPress={() => void run(finish)}
          fullWidth
        />
        <Button label="Back" variant="ghost" onPress={() => setStep('balance')} fullWidth />
      </Screen>
    );
  }

  if (step === 'balance') {
    return (
      <Screen key="balance" contentContainerStyle={{ gap: spacing.lg }}>
        <Text variant="title">What do you have today?</Text>
        <Text color="textMuted">Cash and bank together. It shows how long your money lasts.</Text>
        <AmountForm
          initialPaise={balance}
          saveLabel="Next"
          onSave={async (paise) => toLock(paise)}
        />
        <Button label="Skip for now" variant="ghost" onPress={() => toLock(null)} fullWidth />
        <Button label="Back" variant="ghost" onPress={() => setStep('essentials')} fullWidth />
      </Screen>
    );
  }

  const next = () => {
    setChecked(true);
    setFailed(false);
    if (!offered.some((c) => isBad(choiceFor(c)))) setStep('balance');
  };

  return (
    <Screen
      key="essentials"
      contentContainerStyle={{ gap: spacing.lg }}
      keyboardShouldPersistTaps="handled"
    >
      <Text variant="title">What can't you cut?</Text>
      <Text color="textMuted">
        Pick your essentials, with a rough monthly cost if you know it. The app shows how much of
        this your assets pay for.
      </Text>
      <Card flush>
        {offered.map((c, i) => {
          const choice = choiceFor(c);
          return (
            <View
              key={c.id}
              style={{
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
                gap: spacing.sm,
                borderBottomWidth: i < offered.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}
            >
              <Switch
                label={c.name}
                value={choice.essential}
                onValueChange={(essential) => choose(c.id, { ...choice, essential })}
              />
              {choice.essential ? (
                <TextField
                  label={`${c.name} a month, in rupees`}
                  value={choice.amount}
                  onChangeText={(amount) => choose(c.id, { ...choice, amount })}
                  keyboardType="decimal-pad"
                  placeholder="Optional"
                  error={checked && isBad(choice) ? 'Type a number, like 12000' : undefined}
                />
              ) : null}
            </View>
          );
        })}
      </Card>
      <Button label="Next" onPress={next} fullWidth />
      {problem}
      <Button label="Skip setup" variant="ghost" onPress={() => void run(skipSetup)} fullWidth />
    </Screen>
  );
}
