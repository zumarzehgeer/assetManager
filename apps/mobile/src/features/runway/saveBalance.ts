import type { DateString, Paise } from '@asset-manager/core';

import { getWrites } from '@/db';

/** Records what you have today in cash and bank. Earlier balances are kept. */
export const saveBalance = (amountPaise: Paise, today: DateString) =>
  getWrites().create('cashSnapshots', { date: today, amountPaise, note: null });
