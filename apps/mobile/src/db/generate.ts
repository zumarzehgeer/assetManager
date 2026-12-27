/**
 * Creates the pending entries that repeating rules are due for (plan section 7, point 7).
 *
 * A write the app makes on its own, so it follows F45: rows are only ever
 * added, never changed, and the rule itself is never touched.
 */
import {
  addDays,
  addMonths,
  dueDateIn,
  dueDates,
  isActiveLiability,
  lastDayOfMonth,
  monthOf,
  type DateString,
  type Month,
} from '@asset-manager/core';

import { uuidv5 } from './ids';
import {
  assetsQuery,
  liabilitiesQuery,
  recurringRulesQuery,
  ruleEntriesQuery,
  settingQuery,
} from './queries';
import { generatedThroughKey, writeSetting } from './settings';
import type { Db } from './types';
import { addIfAbsent } from './writes';

interface Asked {
  id: string;
  date: DateString;
  createdAt: string;
}

/** The IDs of the entries this rule would create for a month, whichever its day. */
function idsIn(ruleId: string, month: Month): string[] {
  const end = Number(lastDayOfMonth(month).slice(8));
  return Array.from({ length: end }, (_, i) => uuidv5(ruleId, dueDateIn(month, i + 1)));
}

/**
 * Whether this rule created the entry itself, whatever its date is now. It was due at most two
 * months before it was created, and a month more each way allows for time zones.
 */
function isOwn(ruleId: string, { id, createdAt }: Asked): boolean {
  const created = createdAt.slice(0, 7) as Month;
  return [1, 0, -1, -2, -3].some((n) => idsIn(ruleId, addMonths(created, n)).includes(id));
}

/**
 * One entry a month, so moving the day of a rule never asks about a month again. A created
 * entry's ID says which due date it was for (F8), so editing its date doesn't change the
 * answer. An entry you chose to repeat counts by its date: it has a version 7 ID, or it is
 * from before the rule starts (one that an earlier, deleted rule created).
 */
function askedAbout(
  { id: ruleId, startDate }: { id: string; startDate: DateString },
  month: Month,
  existing: readonly Asked[],
): boolean {
  const created = new Set(idsIn(ruleId, month));
  // Resuming moves the start past this rule's own entries, which still count by their ID.
  const carriedOver = (e: Asked) => e.id[14] !== '5' || (e.date < startDate && !isOwn(ruleId, e));
  return existing.some((e) => created.has(e.id) || (monthOf(e.date) === month && carriedOver(e)));
}

export async function generateDueEntries(
  db: Db,
  { today, now }: { today: DateString; now: Date },
): Promise<boolean> {
  let added = false;
  const rules = await recurringRulesQuery(db);
  const assets = await assetsQuery(db);
  const loans = await liabilitiesQuery(db);

  for (const rule of rules) {
    // Left where it is. Resuming moves its start date past the gap, on every phone.
    if (!rule.isActive) continue;

    const asset = assets.find((a) => a.id === rule.assetId);
    const loan = loans.find((l) => l.id === rule.liabilityId);
    // Sync can deliver a rule before what it points at (F41), so wait for that.
    if ((rule.assetId && !asset) || (rule.liabilityId && !loan)) continue;

    const existing = await ruleEntriesQuery(db, rule.id);

    const key = generatedThroughKey(rule.id);
    const [setting] = await settingQuery(db, key);
    const through = setting?.value ?? null;

    for (const date of dueDates(rule, today, through)) {
      if (askedAbout(rule, monthOf(date), existing)) continue;
      // Nothing more is owed on an inactive asset or a finished loan.
      if (asset && !asset.isActive) continue;
      if (loan && !isActiveLiability(loan, date)) continue;

      // A row that exists (confirmed, skipped or deleted) is left exactly as it is.
      added =
        (await addIfAbsent(db, 'entries', {
          id: uuidv5(rule.id, date),
          kind: rule.kind,
          amountPaise: rule.amountPaise,
          date,
          status: 'pending',
          categoryId: rule.categoryId,
          assetId: rule.assetId,
          liabilityId: rule.liabilityId,
          recurringRuleId: rule.id,
          note: rule.note,
          createdAt: now.toISOString(),
          // Old on purpose, so confirming or skipping on any phone always wins (F9). The day
          // before, because midnight UTC on the day itself is still to come in India's morning.
          updatedAt: `${addDays(date, -1)}T00:00:00.000Z`,
          deletedAt: null,
        })) || added;
    }

    // Only ever forwards, even if the phone's clock has moved back.
    if (through === null || today > through) await writeSetting(db, key, today);
  }
  return added;
}
