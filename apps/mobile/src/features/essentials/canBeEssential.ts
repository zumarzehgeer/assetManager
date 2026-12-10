import { ASSET_PURCHASES_CATEGORY_ID, type Category } from '@asset-manager/core';

/** Whether you can newly mark a category as essential. */
export const canBeEssential = (c: Category) =>
  c.kind === 'expense' && !c.archived && c.id !== ASSET_PURCHASES_CATEGORY_ID;
