/** Theme, app lock, export and about (plan section 10). Accounts and sync come later. */
import Constants from 'expo-constants';
import { Download } from 'lucide-react-native';
import { useState } from 'react';

import { setSetting, THEME } from '@/db';
import { PinSetup, useAppLock } from '@/features/lock';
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
} from '@/ui';

import { shareExport } from './shareExport';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function SettingsScreen() {
  const { preference, setPreference, spacing } = useTheme();
  const today = useToday();
  const lock = useAppLock();
  const run = useAction();
  const [choosingPin, setChoosingPin] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportData = () =>
    void run(async () => {
      setExporting(true);
      try {
        await shareExport(today);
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
            if (lock.enabled) void run(lock.disable);
          }}
        />
        {choosingPin && !lock.enabled ? <PinSetup onDone={() => setChoosingPin(false)} /> : null}
      </Card>

      <SectionHeader title="Your data" />
      <Card style={{ gap: spacing.md }}>
        <Text>
          Everything stays on this phone. Android's own backup may keep a copy in your Google
          account, but export now and then as well.
        </Text>
        <Text variant="caption" color="textMuted">
          One zip of spreadsheet files (CSV). Anyone you send it to can read it.
        </Text>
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
      </Card>
    </Screen>
  );
}
