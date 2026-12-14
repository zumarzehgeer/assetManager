/** What the first-run choices change, kept apart from how the screen looks. */
import { parseAmount, type Category, type Paise } from '@asset-manager/core';

export interface Choice {
  essential: boolean;
  /** The monthly amount as typed; may be empty. */
  amount: string;
}

export interface CategoryChange {
  id: string;
  changes: { isEssential: boolean; monthlyBudgetPaise: Paise | null };
}

/**
 * Only the categories whose answer differs: writing an untouched one would make this phone's
 * copy look newer than a real edit from another phone.
 */
export function categoryChanges(
  categories: readonly Category[],
  choices: ReadonlyMap<string, Choice>,
): CategoryChange[] {
  return categories.flatMap((c) => {
    const choice = choices.get(c.id);
    if (!choice) return [];
    // An amount typed and then switched off is not kept.
    const typed = choice.essential ? parseAmount(choice.amount) : undefined;
    const monthlyBudgetPaise = typed === undefined ? c.monthlyBudgetPaise : typed;
    if (choice.essential === c.isEssential && monthlyBudgetPaise === c.monthlyBudgetPaise) {
      return [];
    }
    return [{ id: c.id, changes: { isEssential: choice.essential, monthlyBudgetPaise } }];
  });
}
