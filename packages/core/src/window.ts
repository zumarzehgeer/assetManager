/** How far back the app must load entries (plan Phase 3). */
import { addMonths, monthOf, type DateString } from './dates';

/** The current month and the 12 before it. */
const MONTHS_LOADED = 13;

export interface WindowInput {
  today: DateString;
  /** The date of the latest cash snapshot, if there is one. */
  snapshotDate: DateString | null;
  /** `balanceAsOf` of each active liability. */
  balanceDates: readonly DateString[];
}

/**
 * The earliest date whose entries the screens must load. Usually 13 months back, but cash
 * and loan balances add up everything since the date you last typed them in.
 */
export function entryWindowStart({ today, snapshotDate, balanceDates }: WindowInput): DateString {
  const usual = `${addMonths(monthOf(today), 1 - MONTHS_LOADED)}-01`;
  const typedIn = snapshotDate === null ? balanceDates : [snapshotDate, ...balanceDates];
  return typedIn.reduce((earliest, date) => (date < earliest ? date : earliest), usual);
}
