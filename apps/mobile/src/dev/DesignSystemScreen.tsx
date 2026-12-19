import { parseRupeesToPaise } from '@asset-manager/core';
import {
  Bus,
  CalendarCheck,
  HeartPulse,
  House,
  Inbox,
  Pencil,
  ShoppingBasket,
  Smartphone,
  Trash2,
  Users,
  UtensilsCrossed,
  Wallet,
  Zap,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { colors as palette, typography, useTheme, type ThemePreference } from '@/theme';
import {
  AmountField,
  AmountKeypad,
  Badge,
  BarCompare,
  Button,
  Card,
  CategoryGrid,
  Chip,
  CoachMark,
  ConfirmDialog,
  DateField,
  EmptyState,
  ErrorScreen,
  Fab,
  Highlight,
  IconButton,
  LedgerRow,
  ListRow,
  Money,
  MonthField,
  MonthSwitcher,
  ProgressBar,
  Screen,
  SectionHeader,
  SegmentedControl,
  Sheet,
  StatTile,
  SwipeRow,
  Switch,
  Text,
  TextField,
  useToast,
  Loading,
} from '@/ui';

import { CoverageStack } from '@/features/home';

const SAMPLE_CATEGORIES = [
  { id: 'rent', label: 'Rent', icon: House },
  { id: 'groceries', label: 'Groceries', icon: ShoppingBasket },
  { id: 'electricity', label: 'Electricity', icon: Zap },
  { id: 'phone', label: 'Phone and internet', icon: Smartphone },
  { id: 'health', label: 'Health', icon: HeartPulse },
  { id: 'transport', label: 'Transport', icon: Bus },
  { id: 'eating-out', label: 'Eating out', icon: UtensilsCrossed },
  { id: 'family', label: 'Family', icon: Users },
];

const THEME_SEGMENTS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Row({ children }: { children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}>
      {children}
    </View>
  );
}

/** Dev-only catalogue of every component in both themes (plan Phase 1). Replaces Storybook. */
export function DesignSystemScreen() {
  const theme = useTheme();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState<'expense' | 'income' | 'asset_cost' | 'emi'>('expense');
  const [chip, setChip] = useState('month');
  const [monthsBack, setMonthsBack] = useState(0);
  const [note, setNote] = useState('');
  const [date, setDate] = useState('2026-12-10');
  const [lastMonth, setLastMonth] = useState('2030-03');
  const [lock, setLock] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [coach, setCoach] = useState(false);

  const amountPaise = parseRupeesToPaise(amount) ?? 0;

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <SectionHeader title="Theme" />
        <SegmentedControl
          accessibilityLabel="Theme"
          segments={THEME_SEGMENTS}
          value={theme.preference}
          onChange={theme.setPreference}
        />

        <SectionHeader title="Colours" />
        <Row>
          {(Object.keys(palette[theme.scheme]) as (keyof typeof theme.colors)[]).map((key) => (
            <View key={key} style={{ width: 96, gap: 4 }}>
              <View
                style={{
                  height: 40,
                  borderRadius: theme.radius.control,
                  backgroundColor: theme.colors[key],
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                }}
              />
              <Text variant="caption">{key}</Text>
            </View>
          ))}
        </Row>

        <SectionHeader title="Type scale" />
        {(Object.keys(typography) as (keyof typeof typography)[]).map((variant) => (
          <Text key={variant} variant={variant} numberOfLines={1}>
            {variant} {typography[variant].fontSize}/{typography[variant].lineHeight}
          </Text>
        ))}

        <SectionHeader title="Money" />
        <Card style={{ gap: theme.spacing.sm }}>
          <Money paise={1500000} kind="income" variant="title" />
          <Money paise={45050} kind="expense" variant="title" />
          <Money paise={-1200000} kind="net" />
          <Money paise={800000} kind="net" />
          <Money paise={10000000} />
          <Money paise={1000000000} alwaysShowPaise />
          <Money paise={12450050} variant="display" />
          <Money paise={18400000} estimate />
        </Card>

        <SectionHeader title="Coverage stack" />
        <CoverageStack
          essentials={SAMPLE_CATEGORIES.slice(0, 4).map((c, i) => ({
            id: c.id,
            label: c.label,
            paise: [1_200_000, 700_000, 150_000, 60_000][i] ?? 0,
          }))}
          assetIncomePaise={1_500_000}
          periodLabel="so far this month"
        />

        <SectionHeader title="Date" />
        <DateField value={date} today="2026-12-10" onChange={setDate} />

        <SectionHeader title="Month of any year" />
        <MonthField value={lastMonth} onChange={setLastMonth} />

        <SectionHeader title="Bars compared" />
        <BarCompare
          series={[
            { name: 'December', tone: 'negative', flow: 'out' },
            { name: 'November', tone: 'pencil', flow: 'out' },
          ]}
          rows={[
            { key: 'rent', label: 'Rent', values: [1_200_000, 1_200_000] },
            { key: 'food', label: 'Groceries', values: [640_000, 712_000] },
          ]}
        />

        <SectionHeader title="Swipe to delete" />
        <Card flush>
          <SwipeRow onDelete={() => setNote('Deleted')}>
            <ListRow
              icon={ShoppingBasket}
              title="Swipe me left"
              onDelete={() => setNote('Deleted')}
            />
          </SwipeRow>
        </Card>

        <SectionHeader title="Ledger" />
        <Card flush>
          <LedgerRow label="Money in" value={<Money paise={2_100_000} kind="income" />} ruled />
          <LedgerRow
            label="Car loan"
            note="₹6,200 a month"
            value={<Money paise={18_400_000} estimate />}
            ruled
          />
          <LedgerRow
            label="Left over"
            value={<Money paise={450_000} kind="net" variant="heading" />}
            total
          />
        </Card>

        <SectionHeader title="Highlighter" />
        <Highlight
          icon={CalendarCheck}
          label="2 entries to confirm"
          detail="Rent and salary were due on the 1st"
          onPress={() => toast.show({ message: 'Opens the entries to confirm' })}
        />

        <SectionHeader title="Buttons" />
        <Row>
          <Button label="Primary" onPress={() => toast.show({ message: 'Primary pressed' })} />
          <Button label="Secondary" variant="secondary" />
          <Button label="Ghost" variant="ghost" />
          <Button label="Delete" variant="destructive" icon={Trash2} />
          <Button label="Saving" loading />
          <Button label="Disabled" disabled />
        </Row>
        <Button label="Full width" fullWidth />
        <Row>
          <IconButton icon={Pencil} label="Edit" />
          <IconButton icon={Trash2} label="Delete" color="negative" />
          <Badge label="Pending" tone="warning" />
          <Badge label="Pro" tone="positive" />
          <Badge label="Not enough data" />
          <Badge label="Over budget" tone="negative" />
        </Row>

        <SectionHeader title="Month switcher" />
        <MonthSwitcher
          label={monthsBack === 0 ? 'This month' : `${monthsBack} months ago`}
          onPrevious={() => setMonthsBack(monthsBack + 1)}
          onNext={() => setMonthsBack(monthsBack - 1)}
          nextDisabled={monthsBack === 0}
        />

        <SectionHeader title="Chips and segments" />
        <Row>
          {['week', 'month', 'year'].map((value) => (
            <Chip
              key={value}
              label={`This ${value}`}
              selected={chip === value}
              onPress={() => setChip(value)}
            />
          ))}
        </Row>
        <SegmentedControl
          accessibilityLabel="Entry kind"
          segments={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
            { value: 'asset_cost', label: 'Asset cost' },
            { value: 'emi', label: 'EMI' },
          ]}
          value={kind}
          onChange={setKind}
        />

        <SectionHeader title="Stats and progress" />
        <Row>
          <StatTile
            label="Income"
            value={<Money paise={2100000} kind="income" variant="title" />}
            caption="₹3,000 more than last month"
          />
          <StatTile
            label="Spending"
            value={<Money paise={1650000} kind="expense" variant="title" />}
          />
        </Row>
        <Card style={{ gap: theme.spacing.sm }}>
          <Text variant="label" color="textMuted">
            Freedom ratio
          </Text>
          <Text variant="title" tabular>
            42%
          </Text>
          <ProgressBar progress={0.42} label="Freedom ratio" />
          <ProgressBar progress={1.3} label="Payback" tone="positive" />
        </Card>

        <SectionHeader title="List rows" />
        <Card flush>
          <ListRow
            icon={ShoppingBasket}
            title="Groceries"
            subtitle="Today · note text"
            trailing={<Money paise={45050} kind="expense" />}
            onPress={() => undefined}
            divider
          />
          <ListRow
            icon={Wallet}
            title="Freelance client"
            subtitle="Asset income"
            trailing={<Money paise={1500000} kind="income" />}
            onPress={() => undefined}
            divider
          />
          <ListRow icon={House} title="Opens another screen" onPress={() => undefined} chevron />
        </Card>

        <SectionHeader title="Form fields" />
        <TextField
          label="Note"
          placeholder="Optional"
          value={note}
          onChangeText={setNote}
          hint="Shown under the entry"
        />
        <AmountField label="Worth now, in rupees" value="1500000" onChangeText={() => undefined} />
        <TextField label="Email" value="not-an-email" error="Enter a valid email address" />
        <Switch
          label="App lock"
          description="Ask for your fingerprint when the app opens"
          value={lock}
          onValueChange={setLock}
        />

        <SectionHeader title="Category grid" />
        <CategoryGrid
          items={SAMPLE_CATEGORIES}
          onSelect={(id) => toast.show({ message: `Picked ${id}` })}
        />

        <SectionHeader title="Amount keypad" />
        <Card style={{ gap: theme.spacing.md }}>
          <AmountKeypad value={amount} onChange={setAmount} />
          <Text variant="caption" color="textMuted">
            Stored as {amountPaise} paise
          </Text>
        </Card>

        <SectionHeader title="Overlays" />
        <Row>
          <Button label="Open sheet" variant="secondary" onPress={() => setSheetOpen(true)} />
          <Button
            label="Toast with Undo"
            variant="secondary"
            onPress={() =>
              toast.show({
                message: 'Expense saved',
                actionLabel: 'Undo',
                onAction: () => toast.show({ message: 'Undone' }),
              })
            }
          />
          <Button label="Confirm dialog" variant="secondary" onPress={() => setDialogOpen(true)} />
          <Button label="Coach mark" variant="secondary" onPress={() => setCoach(true)} />
        </Row>

        <SectionHeader title="Loading" />
        <Card>
          <Loading />
        </Card>

        <SectionHeader title="Empty state" />
        <Card>
          <EmptyState
            icon={Inbox}
            title="No entries yet"
            message="Tap + to log your first expense."
            actionLabel="Add entry"
            onAction={() => undefined}
          />
        </Card>

        <SectionHeader title="Error screen" />
        <Card flush style={{ height: 320 }}>
          <ErrorScreen onRetry={() => toast.show({ message: 'Retry pressed' })} />
        </Card>
      </Screen>

      <Fab onPress={() => setSheetOpen(true)} />

      <Sheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="Quick add (preview)">
        <AmountKeypad value={amount} onChange={setAmount} />
        <Button label="Done" fullWidth onPress={() => setSheetOpen(false)} />
      </Sheet>

      {coach ? (
        <CoachMark
          target={{ centerX: 60, bottom: 40, width: 72, height: 56 }}
          title="A tip"
          message="Points at one control and dims the rest."
          progress="1 of 1"
          actionLabel="Got it"
          onAction={() => setCoach(false)}
          onSkip={() => setCoach(false)}
        />
      ) : null}

      <ConfirmDialog
        visible={dialogOpen}
        title="Delete this entry?"
        message="You can undo for a few seconds after deleting."
        confirmLabel="Delete"
        destructive
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => {
          setDialogOpen(false);
          toast.show({ message: 'Entry deleted', actionLabel: 'Undo', onAction: () => undefined });
        }}
      />
    </View>
  );
}
