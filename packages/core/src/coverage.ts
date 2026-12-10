import type { Paise } from './money';

export interface Essential {
  id: string;
  label: string;
  /** Monthly cost in paise. */
  paise: Paise;
}

export interface CoveredEssential extends Essential {
  /** How much of this essential asset income pays for, in paise. */
  coveredPaise: Paise;
  /** 0 to 1. */
  share: number;
}

export interface Coverage {
  rows: CoveredEssential[];
  totalPaise: Paise;
  /** Asset income left over after every essential is paid for. */
  sparePaise: Paise;
  /**
   * Whole percent of essentials covered, rounded down so 99.6% never shows as 100%. At most
   * 100; below zero when assets cost more than they earned.
   */
  percent: number;
}

/**
 * Pours asset income into essentials, largest bill first, so the ratio reads as
 * "my assets pay my rent" rather than an abstract number (docs/DESIGN.md, section 2).
 */
export function allocateCoverage(essentials: Essential[], assetIncomePaise: Paise): Coverage {
  const sorted = essentials
    .filter((e) => e.paise > 0)
    .sort((a, b) => b.paise - a.paise || a.label.localeCompare(b.label));
  let remaining = Math.max(0, assetIncomePaise);
  const rows = sorted.map((essential) => {
    const coveredPaise = Math.min(remaining, essential.paise);
    remaining -= coveredPaise;
    return { ...essential, coveredPaise, share: coveredPaise / essential.paise };
  });
  const totalPaise = sorted.reduce((sum, e) => sum + e.paise, 0);
  const coveredTotal = rows.reduce((sum, r) => sum + r.coveredPaise, 0);
  const earned = assetIncomePaise < 0 ? assetIncomePaise : coveredTotal;
  const percent = totalPaise === 0 ? 0 : Math.floor((earned * 100) / totalPaise);
  return { rows, totalPaise, sparePaise: remaining, percent };
}
