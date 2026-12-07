import { Redirect } from 'expo-router';
import { CalendarCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import {
  Card,
  CoverageStack,
  Fab,
  Highlight,
  LedgerRow,
  Money,
  MonthSwitcher,
  Screen,
  Text,
  type Essential,
} from '@/ui';

/** Made-up numbers, only for judging the layout. */
const SAMPLE_ESSENTIALS: Essential[] = [
  { id: 'rent', label: 'Rent', paise: 1_200_000 },
  { id: 'groceries', label: 'Groceries', paise: 700_000 },
  { id: 'electricity', label: 'Electricity', paise: 150_000 },
  { id: 'phone', label: 'Phone and internet', paise: 60_000 },
  { id: 'health', label: 'Health', paise: 140_000 },
];

const MONTHS = ['October 2026', 'November 2026', 'December 2026'];
const ASSET_INCOME = [1_050_000, 1_260_000, 1_500_000];

/**
 * Dev-only: Home laid out with the design system and sample data (docs/DESIGN.md, section 2).
 * The real Home screen is built in Phase 4 on top of the local database.
 */
export default function HomePreview() {
  const { spacing } = useTheme();
  const [index, setIndex] = useState(MONTHS.length - 1);

  if (!__DEV__) return <Redirect href="/" />;

  const month = MONTHS[index] ?? '';
  const isCurrent = index === MONTHS.length - 1;

  return (
    <View style={{ flex: 1 }}>
      <Screen contentContainerStyle={{ gap: spacing.xxl }}>
        <MonthSwitcher
          label={month}
          onPrevious={() => setIndex(Math.max(0, index - 1))}
          onNext={() => setIndex(Math.min(MONTHS.length - 1, index + 1))}
          nextDisabled={isCurrent}
        />

        <CoverageStack
          key={month}
          essentials={SAMPLE_ESSENTIALS}
          assetIncomePaise={ASSET_INCOME[index] ?? 0}
          periodLabel={isCurrent ? 'so far this month' : `in ${month.split(' ')[0]}`}
        />

        <Card flush>
          <LedgerRow
            label="Money in"
            value={<Money paise={2_100_000} kind="income" variant="body" />}
            ruled
          />
          <LedgerRow
            label="Money out"
            value={<Money paise={1_650_000} kind="expense" variant="body" />}
            ruled
          />
          <LedgerRow
            label="Left over"
            value={<Money paise={450_000} kind="net" variant="heading" />}
            total
          />
        </Card>

        <View style={{ gap: spacing.sm }}>
          <Text color="textMuted">Your cash lasts until about</Text>
          <Text variant="title">August 2027</Text>
          <Text variant="caption" color="textMuted">
            ≈8 months on essentials alone, from ₹2,40,000 in cash and bank
          </Text>
        </View>

        {isCurrent ? (
          <Highlight
            icon={CalendarCheck}
            label="2 entries to confirm"
            detail="Rent and salary were due on the 1st"
            onPress={() => undefined}
          />
        ) : null}
      </Screen>
      <Fab onPress={() => undefined} />
    </View>
  );
}
