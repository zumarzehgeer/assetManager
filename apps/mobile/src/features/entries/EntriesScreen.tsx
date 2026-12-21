/** Every entry of a month, grouped by day, with filters (plan section 10). */
import {
  addMonths,
  formatDay,
  formatMonth,
  lastDayOfMonth,
  monthOf,
  type EntryKind,
  type Month,
} from '@asset-manager/core';
import { List, SearchX } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, SectionList, View } from 'react-native';

import { useEntries, useEntriesSince } from '@/db';
import { useSyncRefresh } from '@/features/account';
import { useToday } from '@/lib';
import { useTheme } from '@/theme';
import { Button, Chip, EmptyState, Loading, Money, MonthSwitcher, Text, TextField } from '@/ui';

import { EntryRow } from './EntryRow';
import {
  filterEntries,
  groupByDay,
  KINDS,
  NO_FILTER,
  type EntryFilter,
  type Lookup,
} from './model';
import { QuickAddSheet } from './QuickAddSheet';
import { SpendingCompare } from './SpendingCompare';
import { useDeleteEntry } from './useDeleteEntry';
import { useLookup } from './useLookup';

/** A month and kind of money to show, asked for from another screen. */
export interface EntriesRequest {
  month: Month;
  kind: 'income' | 'out';
  /** Changes with every request, so asking twice works. */
  at: string;
}

/** Before and after anything that could be logged: "everything" and "nothing". */
const EVER = '0000-01-01';
const NEVER = '9999-12-31';

export interface EntriesScreenProps {
  /** Quick add has nothing to offer for this kind of entry yet. */
  onSetUp?: (kind: EntryKind) => void;
  onOpen: (id: string) => void;
  request?: EntriesRequest;
}

export function EntriesScreen({ onOpen, request, onSetUp }: EntriesScreenProps) {
  const { colors, spacing } = useTheme();
  const refreshControl = useSyncRefresh();
  const today = useToday();
  // `null` follows the calendar, so the list moves on when a new month starts.
  const [picked, setMonth] = useState<Month | null>(null);
  const month = picked ?? monthOf(today);
  const [filter, setFilter] = useState<EntryFilter>(NO_FILTER);
  const entries = useEntries(month);
  // A search looks through every month; nothing is read for it until there is something to find.
  const searching = filter.search.trim() !== '';
  const everything = useEntriesSince(searching ? EVER : NEVER);
  const listed = searching ? everything : entries;
  const [comparing, setComparing] = useState(false);
  const [finding, setFinding] = useState(false);
  const [adding, setAdding] = useState(false);
  const lookup = useLookup();
  const remove = useDeleteEntry();

  const [answered, setAnswered] = useState<string>();
  if (request && request.at !== answered) {
    setAnswered(request.at);
    setMonth(request.month >= monthOf(today) ? null : request.month);
    setFilter({ ...NO_FILTER, kind: request.kind });
    setFinding(false);
    setComparing(false);
  }

  const days = useMemo(() => groupByDay(filterEntries(listed ?? [], filter)), [listed, filter]);
  const change = (part: Partial<EntryFilter>) => setFilter((f) => ({ ...f, ...part }));
  const goTo = (next: Month) => {
    setMonth(next >= monthOf(today) ? null : next);
    // The category you filtered by may not appear in another month.
    change({ categoryId: null });
  };

  // Closing takes the filters with it, so nothing is hidden by something out of sight.
  const toggleFinding = () => {
    if (finding) change({ categoryId: null, search: '' });
    setFinding(!finding);
  };

  const header = (
    <View style={{ gap: spacing.md, padding: spacing.lg }}>
      <MonthSwitcher
        label={formatMonth(month)}
        onPrevious={() => goTo(addMonths(month, -1))}
        onNext={() => goTo(addMonths(month, 1))}
        nextDisabled={month >= monthOf(today)}
        onThisMonth={() => goTo(monthOf(today))}
      />
      <ChipRow>
        {[
          { value: 'all' as const, label: 'All' },
          // Only offered when you came asking for it.
          ...(filter.kind === 'out' ? [{ value: 'out' as const, label: 'Money out' }] : []),
          ...KINDS,
        ].map((k) => (
          <Chip
            key={k.value}
            label={k.label}
            selected={filter.kind === k.value}
            onPress={() => change({ kind: k.value, categoryId: null })}
          />
        ))}
      </ChipRow>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
        <Button
          label={finding ? 'Close search and filter' : 'Search and filter'}
          variant="ghost"
          onPress={toggleFinding}
        />
        <Button
          label={comparing ? 'Hide comparison' : 'Compare with last month'}
          variant="ghost"
          onPress={() => setComparing(!comparing)}
        />
      </View>
      {finding ? (
        <>
          {lookup ? (
            <CategoryChips
              lookup={lookup}
              used={filterEntries(listed ?? [], { ...NO_FILTER, kind: filter.kind })}
              selected={filter.categoryId}
              onSelect={(categoryId) => change({ categoryId })}
            />
          ) : null}
          <TextField
            label="Search notes"
            value={filter.search}
            onChangeText={(search) => change({ search })}
          />
          {searching ? (
            <Text variant="caption" color="textMuted">
              Searching every month.
            </Text>
          ) : null}
        </>
      ) : null}
      {comparing && entries && lookup ? (
        <SpendingCompare month={month} entries={entries} lookup={lookup} />
      ) : null}
    </View>
  );

  const loaded = listed !== undefined && lookup !== undefined;
  const empty = !loaded ? (
    <Loading />
  ) : !searching && listed.length === 0 ? (
    <EmptyState
      icon={List}
      title={`Nothing in ${formatMonth(month)}`}
      message="What you spend and earn shows up here."
      actionLabel="Add entry"
      onAction={() => setAdding(true)}
    />
  ) : (
    <EmptyState
      icon={SearchX}
      title="No entries match"
      actionLabel="Clear filters"
      onAction={() => setFilter(NO_FILTER)}
    />
  );

  const current = monthOf(today);

  return (
    <View style={{ flex: 1 }}>
      <SectionList
        refreshControl={refreshControl}
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ paddingBottom: spacing.xxxl * 3 }}
        sections={loaded ? days : []}
        keyExtractor={(entry) => entry.id}
        // An element rather than a component, so typing in the search box keeps its focus.
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        renderSectionHeader={({ section }) => (
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: spacing.md,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.sm,
              backgroundColor: colors.bg,
            }}
          >
            <Text variant="label" color="textMuted" accessibilityRole="header">
              {formatDay(section.date, today)}
            </Text>
            <Money paise={section.netPaise} kind="net" variant="label" />
          </View>
        )}
        renderItem={({ item }) =>
          lookup ? (
            <EntryRow
              entry={item}
              lookup={lookup}
              onOpen={onOpen}
              onDelete={(id) => void remove(id)}
            />
          ) : null
        }
      />
      {/* On a past month, the new entry starts in that month, or it would not appear here. */}
      <QuickAddSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onSetUp={onSetUp}
        startDate={month < current ? lastDayOfMonth(month) : undefined}
      />
    </View>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  const { spacing } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.sm }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

/** One chip for each category that has entries this month. Tap again to clear. */
function CategoryChips({
  lookup,
  used,
  selected,
  onSelect,
}: {
  lookup: Lookup;
  used: readonly { categoryId: string | null }[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const ids = new Set(used.map((e) => e.categoryId));
  // The chosen one stays even with nothing left in it, so it can be turned off.
  const categories = lookup.categories.filter((c) => ids.has(c.id) || c.id === selected);
  if (categories.length < 2 && selected === null) return null;

  return (
    <ChipRow>
      {categories.map((c) => (
        <Chip
          key={c.id}
          label={c.name}
          selected={selected === c.id}
          onPress={() => onSelect(selected === c.id ? null : c.id)}
        />
      ))}
    </ChipRow>
  );
}
