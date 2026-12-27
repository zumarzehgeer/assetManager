import { generateDueEntries } from './generate';
import { uuidv5 } from './ids';
import { entries, recurringRules, settings } from './schema';
import { openTestDb } from './testing/testDb';
import type { Db } from './types';
import { createWrites, type NewValues } from './writes';

const CATEGORY = '00000000-0000-4000-8000-000000000001';
const now = new Date('2026-12-14T09:00:00.000Z');

let db: Db;
let writes: ReturnType<typeof createWrites>;
let n = 0;

beforeEach(async () => {
  ({ db } = await openTestDb());
  writes = createWrites(db, {
    now: () => now,
    newId: () => `00000000-0000-4000-8000-${String(++n + 100).padStart(12, '0')}`,
  });
});

const rule = (over: Partial<NewValues<'recurringRules'>> = {}) =>
  writes.create('recurringRules', {
    kind: 'expense',
    amountPaise: 1_000_000,
    categoryId: CATEGORY,
    assetId: null,
    liabilityId: null,
    note: 'Rent',
    frequency: 'monthly',
    dayOfMonth: 5,
    startDate: '2026-01-01',
    isReliable: false,
    isActive: true,
    ...over,
  });

const run = (today = '2026-12-14') => generateDueEntries(db, { today, now });
const rows = () => db.select().from(entries);

it('creates what is due, pending and stamped as older than anything you do', async () => {
  const id = await rule();
  await run();

  const made = await rows();
  expect(made.map((e) => e.date).sort()).toEqual(['2026-11-05', '2026-12-05']);
  expect(made.find((e) => e.date === '2026-12-05')).toMatchObject({
    id: uuidv5(id, '2026-12-05'),
    status: 'pending',
    amountPaise: 1_000_000,
    categoryId: CATEGORY,
    recurringRuleId: id,
    note: 'Rent',
    updatedAt: '2026-12-04T00:00:00.000Z',
    dirty: true,
  });
});

it('never brings back an entry that was skipped or deleted, or touches the rule', async () => {
  const id = await rule();
  const [before] = await db.select().from(recurringRules);
  await run();
  await writes.update('entries', uuidv5(id, '2026-12-05'), { status: 'skipped' });
  await writes.remove('entries', uuidv5(id, '2026-11-05'));

  // Even a phone that has forgotten how far it got (F40).
  await db.delete(settings);
  await run();

  const made = await rows();
  expect(made).toHaveLength(2);
  expect(made.filter((e) => e.status === 'skipped')).toHaveLength(1);
  expect(made.filter((e) => e.deletedAt !== null)).toHaveLength(1);
  expect((await db.select().from(recurringRules))[0]).toEqual(before);
});

it('carries on from where this phone got to', async () => {
  await rule();
  await run('2026-12-04');
  expect(await rows()).toHaveLength(2); // 5 October and 5 November
  await run('2026-12-05');
  expect(await rows()).toHaveLength(3);
  await run('2026-12-05');
  expect(await rows()).toHaveLength(3);
});

it('leaves paused rules alone', async () => {
  await rule({ isActive: false });
  await run();
  expect(await rows()).toHaveLength(0);
});

it('does not ask about the months a rule was paused, on a phone that only sees it resumed', async () => {
  const id = await rule({ startDate: '2026-01-01' });
  await run('2026-09-20');
  const before = (await rows()).length;
  // Paused and resumed on another phone; this one hears of both at once.
  await writes.update('recurringRules', id, { startDate: '2026-12-01', isActive: true });
  await run();
  expect(
    (await rows())
      .map((e) => e.date)
      .sort()
      .slice(before),
  ).toEqual(['2026-12-05']);
});

it('creates nothing for an inactive asset or a finished loan, or one not there yet', async () => {
  const assetId = await writes.create('assets', {
    name: 'Room',
    type: 'property',
    currentValuePaise: null,
    purchaseCostPaise: null,
    acquiredOn: null,
    isActive: false,
    note: null,
  });
  const liabilityId = await writes.create('liabilities', {
    name: 'Bike',
    monthlyPaymentPaise: 500_000,
    balancePaise: 0,
    balanceAsOf: '2026-10-01',
    endsOn: null,
    isActive: true,
  });
  await rule({ kind: 'income', categoryId: null, assetId });
  await rule({ kind: 'liability_payment', categoryId: null, liabilityId });
  await rule({ kind: 'asset_cost', categoryId: null, assetId: CATEGORY });
  await run();
  expect(await rows()).toHaveLength(0);
});

it('asks once a month, even after the day of the rule is changed', async () => {
  const id = await rule({ dayOfMonth: 1, startDate: '2026-12-01' });
  await run();
  await writes.update('recurringRules', id, { dayOfMonth: 20 });
  await run('2026-12-20');
  expect(await rows()).toHaveLength(1);
});

it('still asks for a month after an entry from the month before is moved into it', async () => {
  const id = await rule();
  await run('2026-11-05');
  await writes.update('entries', uuidv5(id, '2026-11-05'), {
    date: '2026-12-02',
    status: 'confirmed',
  });
  await run();
  expect((await rows()).map((e) => e.date).sort()).toContain('2026-12-05');
});

it("counts an entry carried over from a deleted rule as that month's", async () => {
  const old = await rule({ startDate: '2026-12-01' });
  await run();
  const id = uuidv5(old, '2026-12-05');
  await writes.remove('recurringRules', old);
  // "Repeat monthly" on it: a new rule, linked to the entry, starting after it.
  const next = await rule({ dayOfMonth: 20, startDate: '2026-12-14' });
  await writes.update('entries', id, { status: 'confirmed', recurringRuleId: next });
  await run('2026-12-20');
  expect(await rows()).toHaveLength(1);
});

it('says whether it added anything, so a sync is only planned when it did', async () => {
  await rule();
  expect(await run()).toBe(true);
  expect(await run()).toBe(false);
});

it('asks for the month a rule is resumed in, even with an earlier entry moved into it', async () => {
  const id = await rule();
  await run('2026-11-05');
  await writes.update('entries', uuidv5(id, '2026-11-05'), {
    date: '2026-12-02',
    status: 'confirmed',
  });
  // Paused, then resumed on 3 December: the start date moves up to that day.
  await writes.update('recurringRules', id, { startDate: '2026-12-03', isActive: true });
  await run('2026-12-05');
  expect((await rows()).map((e) => e.date)).toContain('2026-12-05');
});
