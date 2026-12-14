/** The export's files (plan section 10): every row, with names in place of IDs. */
import { rupeesDecimal } from '@asset-manager/core';

import type { ExportRows } from '@/db';

type Cell = string | number | boolean | null;

/** Excel needs this to read ₹ and other non-English text correctly. */
const BOM = '\uFEFF';

function cell(value: Cell): string {
  if (value === null) return '';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  let text = String(value);
  // Stops a spreadsheet running a note that looks like a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function csv(header: string[], rows: Cell[][]): string {
  return BOM + [header, ...rows].map((row) => `${row.map(cell).join(',')}\r\n`).join('');
}

/** A number, not text, so it is never treated as a formula. */
const rupees = (paise: number | null) => (paise === null ? null : rupeesDecimal(paise));

export function exportFiles(data: ExportRows): Record<string, string> {
  const namesOf = (rows: readonly { id: string; name: string }[]) => {
    const names = new Map(rows.map((r) => [r.id, r.name]));
    return (id: string | null) => (id === null ? null : (names.get(id) ?? 'Unknown'));
  };
  const category = namesOf(data.categories);
  const asset = namesOf(data.assets);
  const liability = namesOf(data.liabilities);

  return {
    'entries.csv': csv(
      ['date', 'kind', 'amount_rupees', 'status', 'category', 'asset', 'liability', 'note'],
      data.entries.map((e) => [
        e.date,
        e.kind,
        rupees(e.amountPaise),
        e.status,
        category(e.categoryId),
        asset(e.assetId),
        liability(e.liabilityId),
        e.note,
      ]),
    ),
    'assets.csv': csv(
      [
        'name',
        'type',
        'current_value_rupees',
        'purchase_cost_rupees',
        'acquired_on',
        'active',
        'note',
      ],
      data.assets.map((a) => [
        a.name,
        a.type,
        rupees(a.currentValuePaise),
        rupees(a.purchaseCostPaise),
        a.acquiredOn,
        a.isActive,
        a.note,
      ]),
    ),
    'liabilities.csv': csv(
      ['name', 'monthly_payment_rupees', 'balance_rupees', 'balance_as_of', 'ends_on', 'active'],
      data.liabilities.map((l) => [
        l.name,
        rupees(l.monthlyPaymentPaise),
        rupees(l.balancePaise),
        l.balanceAsOf,
        l.endsOn,
        l.isActive,
      ]),
    ),
    'categories.csv': csv(
      ['name', 'kind', 'essential', 'monthly_budget_rupees', 'archived'],
      data.categories.map((c) => [
        c.name,
        c.kind,
        c.isEssential,
        rupees(c.monthlyBudgetPaise),
        c.archived,
      ]),
    ),
    'cash_snapshots.csv': csv(
      ['date', 'amount_rupees', 'note'],
      data.cashSnapshots.map((s) => [s.date, rupees(s.amountPaise), s.note]),
    ),
  };
}
