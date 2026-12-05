// ---------------------------------------------------------------------------
// Approved pricing — reverse calculation from a signed-off lump sum
//
// The commercial department signs off one number per group (all columns, all
// vessels) at a stated profit margin. This module turns that lump sum back into
// a price per tag: the implied cost base is price / (1 + margin), and that cost
// base is apportioned across the tags in proportion to their cost basis —
// take-off (direct + overhead) plus the orientation adders for transport
// saddle, internals welding and SRN nozzles. Prices are
// whole BHD and the last fils are spread by largest remainder so the group
// always adds up to the approved number exactly.
// ---------------------------------------------------------------------------

export interface ApprovedUnit {
  tag: string;
  name: string;
  /** apportionment basis for one unit: take-off + orientation adders, BHD */
  cost: number;
  /** pure take-off cost (direct + overhead) when `cost` also carries adders */
  takeoff?: number;
  /** orientation adders included in `cost` (saddle, internals weld, SRN) */
  adders?: number;
  /** fabricated mass of the unit, kg */
  weightKg?: number;
  orientation?: "Vertical" | "Horizontal";
  saddles?: number;
  internals?: number;
  srnNozzles?: number;
  /** why the orientation adders were added, in words */
  remarks?: string;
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
  /** approved price per kg of fabricated mass, BHD/kg */
  pricePerKg: number;
}

export interface ApprovedGroup {
  approved: number;
  marginPct: number;
  /** Σ pure take-off cost (direct + overhead) of the group */
  takeoff: number;
  /** Σ apportionment basis — take-off + orientation adders */
  basis: number;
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
  const takeoff = units.reduce((a, u) => a + (u.takeoff ?? u.cost), 0);
  const basis = units.reduce((a, u) => a + u.cost, 0);
  const costBase = impliedCost(approved, marginPct);
  const weight = basis > 0 ? basis : 1;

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
      pricePerKg: u.weightKg && u.weightKg > 0 ? price / u.weightKg : 0,
    };
  });

  return {
    approved,
    marginPct,
    takeoff,
    basis,
    costBase,
    profit: approved - costBase,
    uplift: basis > 0 ? costBase / basis : 0,
    lines,
  };
}

export const groupTotals = (g: ApprovedGroup) => ({
  takeoff: g.lines.reduce((a, l) => a + l.cost, 0),
  impliedCost: g.lines.reduce((a, l) => a + l.impliedCost, 0),
  profit: g.lines.reduce((a, l) => a + l.profit, 0),
  price: g.lines.reduce((a, l) => a + l.price, 0),
});
