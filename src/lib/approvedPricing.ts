// ---------------------------------------------------------------------------
// Approved pricing — reverse calculation from a signed-off lump sum
//
// The commercial department signs off one number per group (all columns, all
// vessels) at a stated profit margin. This module turns that lump sum back into
// a price per tag: the implied cost base is price / (1 + margin), and that cost
// base is apportioned across the tags in proportion to their take-off cost
// (direct + overhead, i.e. everything the profit is earned on). Prices are
// whole BHD and the last fils are spread by largest remainder so the group
// always adds up to the approved number exactly.
// ---------------------------------------------------------------------------

export interface ApprovedUnit {
  tag: string;
  name: string;
  /** take-off cost base for one unit: direct + overhead, BHD */
  cost: number;
}

export interface ApprovedLine extends ApprovedUnit {
  /** share of the approved group total, 0..1 */
  share: number;
  /** apportioned approved price, whole BHD */
  price: number;
  /** price / (1 + margin) — the cost the price is built on */
  impliedCost: number;
  /** price − impliedCost */
  profit: number;
}

export interface ApprovedGroup {
  approved: number;
  marginPct: number;
  /** Σ take-off cost base of the group */
  takeoff: number;
  /** approved / (1 + margin) */
  costBase: number;
  profit: number;
  /** costBase / takeoff — how far the approved price sits above the take-off */
  uplift: number;
  lines: ApprovedLine[];
}

/** cost base implied by a price quoted at a profit margin */
export function impliedCost(price: number, marginPct: number): number {
  return price / (1 + marginPct / 100);
}

/**
 * Distribute an approved group total over its units.
 *
 * Allocation weight is the take-off cost base, so a unit that costs twice as
 * much to build carries twice the price. Every unit is then re-priced at the
 * same margin, which keeps the group margin exactly on target.
 */
export function approvedGroup(
  units: ApprovedUnit[],
  approved: number,
  marginPct: number,
): ApprovedGroup {
  const takeoff = units.reduce((a, u) => a + u.cost, 0);
  const costBase = impliedCost(approved, marginPct);
  const weight = takeoff > 0 ? takeoff : 1;

  const exact = units.map((u) => (approved * u.cost) / weight);
  const prices = exact.map((v) => Math.floor(v));
  let remainder = Math.round(approved) - prices.reduce((a, v) => a + v, 0);
  const byFraction = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder && byFraction.length > 0; k += 1) {
    prices[byFraction[k % byFraction.length].i] += 1;
  }

  const lines: ApprovedLine[] = units.map((u, i) => {
    const price = prices[i];
    const cost = impliedCost(price, marginPct);
    return {
      ...u,
      share: approved > 0 ? price / approved : 0,
      price,
      impliedCost: cost,
      profit: price - cost,
    };
  });

  return {
    approved,
    marginPct,
    takeoff,
    costBase,
    profit: approved - costBase,
    uplift: takeoff > 0 ? costBase / takeoff : 0,
    lines,
  };
}

export const groupTotals = (g: ApprovedGroup) => ({
  takeoff: g.lines.reduce((a, l) => a + l.cost, 0),
  impliedCost: g.lines.reduce((a, l) => a + l.impliedCost, 0),
  profit: g.lines.reduce((a, l) => a + l.profit, 0),
  price: g.lines.reduce((a, l) => a + l.price, 0),
});
