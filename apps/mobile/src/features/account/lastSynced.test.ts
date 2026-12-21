import { lastSyncedText } from './lastSynced';

const now = new Date('2026-03-10T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

it.each([
  [null, 'Not synced yet'],
  [ago(10_000), 'Last synced just now'],
  [ago(5 * 60_000), 'Last synced 5 min ago'],
  [ago(3 * 3_600_000), 'Last synced 3 h ago'],
  [ago(24 * 3_600_000), 'Last synced 1 day ago'],
  [ago(50 * 3_600_000), 'Last synced 2 days ago'],
])('says %p as "%s"', (iso, text) => {
  expect(lastSyncedText(iso, now)).toBe(text);
});
