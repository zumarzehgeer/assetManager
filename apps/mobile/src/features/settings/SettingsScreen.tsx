/** Theme, app lock, account, export and about (plan section 10). */
import { formatDay } from '@asset-manager/core';
import Constants from 'expo-constants';
import { Download } from 'lucide-react-native';
import { useState } from 'react';
import { Linking } from 'react-native';

import { LAST_EXPORT, LAST_SYNCED, setSetting, SYNC_ACCOUNT, THEME, useSetting } from '@/db';
import { AccountSection } from '@/features/account';
import { useBilling } from '@/features/billing';
import { ConfirmIdentity, PinSetup, useAppLock } from '@/features/lock';
import { useToday } from '@/lib';
import { useTheme, type ThemePreference } from '@/theme';
import {
  Button,
  Card,
  Screen,
  SectionHeader,
  SegmentedControl,
  Switch,
  Text,
  useAction,
  useToast,
} from '@/ui';

import { aboutLinks } from './links';
import { shareExport } from './shareExport';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export interface SettingsScreenProps {
  /** Open the Pro screen. */
  onOpenPro: () => void;
}

export function SettingsScreen({ onOpenPro }: SettingsScreenProps) {
  const { privacyUrl, supportEmail } = aboutLinks;
  const billing = useBilling();
  const { preference, setPreference, spacing } = useTheme();
  const today = useToday();
  const lock = useAppLock();
  const run = useAction();
  const toast = useToast();
  const lastExport = useSetting(LAST_EXPORT);
  // Set from the first sign-in until the data here is let go, so also after signing out.
  const tiedTo = useSetting(SYNC_ACCOUNT);
  // Nothing is sent before the email is confirmed, so being tied to an account isn't enough.
  const lastSynced = useSetting(LAST_SYNCED);
  const onServer = typeof tiedTo === 'string' && typeof lastSynced === 'string';
  const [choosingPin, setChoosingPin] = useState(false);
  /** What you are being asked to prove who you are for. */
  const [asking, setAsking] = useState<'off' | 'change' | null>(null);
  const [changing, setChanging] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportData = () =>
    void run(async () => {
      setExporting(true);
      try {
        await shareExport(today);
        // Android doesn't say whether it was then sent anywhere, only that it was made.
        await setSetting(LAST_EXPORT, today);
      } finally {
        setExporting(false);
      }
    });

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <SectionHeader title="Theme" />
      <SegmentedControl
        segments={THEMES}
        value={preference}
        onChange={(next) => {
          setPreference(next);
          void run(() => setSetting(THEME, next));
        }}
        accessibilityLabel="Theme"
      />

      <SectionHeader title="App lock" />
      <Card style={{ gap: spacing.md }}>
        <Switch
          label="Lock the app"
          description="Asks for your fingerprint, face or a PIN"
          value={lock.enabled || choosingPin}
          onValueChange={(on) => {
            if (on) return setChoosingPin(true);
            setChoosingPin(false);
            setChanging(false);
            if (lock.enabled) setAsking('off');
          }}
        />
        {choosingPin && !lock.enabled ? <PinSetup onDone={() => setChoosingPin(false)} /> : null}
        {lock.enabled && !asking && !changing ? (
          <Button label="Change PIN" variant="secondary" onPress={() => setAsking('change')} />
        ) : null}
        {lock.enabled && asking ? (
          <ConfirmIdentity
            // A new question for each reason, so a fingerprint is offered again.
            key={asking}
            reason={
              asking === 'off'
                ? 'To turn the lock off, enter your PIN.'
                : 'To change your PIN, enter the one you have.'
            }
            onConfirmed={() => {
              setAsking(null);
              if (asking === 'off') void run(lock.disable);
              else setChanging(true);
            }}
            onCancel={() => setAsking(null)}
          />
        ) : null}
        {lock.enabled && changing ? (
          <PinSetup
            changing
            onDone={() => {
              setChanging(false);
              toast.show({ message: 'PIN changed' });
            }}
          />
        ) : null}
      </Card>

      {billing.available ? (
        <>
          <SectionHeader title="Pro" />
          <Card style={{ gap: spacing.md }}>
            <Text>
              {billing.subscribed
                ? 'You have Asset Manager Pro.'
                : 'Pro has no limit on assets, and ranks them by what they earn.'}
            </Text>
            <Button
              label={billing.subscribed ? 'Manage Pro' : 'See Pro'}
              variant="secondary"
              onPress={onOpenPro}
              fullWidth
            />
          </Card>
        </>
      ) : null}

      <AccountSection />

      <SectionHeader title="Your data" />
      <Card style={{ gap: spacing.md }}>
        <Text>
          {onServer
            ? 'Your data is on this phone, with a copy in your account on our server.'
            : 'Everything stays on this phone.'}{' '}
          Android's own backup may keep a copy in your Google account, but export now and then as
          well.
        </Text>
        <Text variant="caption" color="textMuted">
          One zip of spreadsheet files (CSV). Anyone you send it to can read it.
        </Text>
        {lastExport === undefined ? null : (
          <Text variant="caption" color="textMuted">
            {lastExport === null
              ? 'Not exported yet.'
              : `Last export: ${formatDay(lastExport, today)}.`}
          </Text>
        )}
        <Button
          label="Export to CSV"
          icon={Download}
          variant="secondary"
          onPress={exportData}
          loading={exporting}
          fullWidth
        />
      </Card>

      <SectionHeader title="About" />
      <Card>
        <Text>Asset Manager {Constants.expoConfig?.version}</Text>
        <Text variant="caption" color="textMuted">
          No ads and no tracking.
        </Text>
        {privacyUrl ? (
          <Button
            label="Privacy policy"
            variant="ghost"
            onPress={() => void Linking.openURL(privacyUrl)}
            fullWidth
          />
        ) : null}
        {supportEmail ? (
          <Button
            label="Contact support"
            variant="ghost"
            onPress={() => void Linking.openURL(`mailto:${supportEmail}`)}
            fullWidth
          />
        ) : null}
      </Card>
    </Screen>
  );
}
