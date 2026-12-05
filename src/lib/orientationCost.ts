// ---------------------------------------------------------------------------
// Orientation cost distribution — why a vertical costs more
//
// Two units of the same mass do not cost the same to build. A vertical column
// or vessel needs a transport saddle / cradle to leave the shop and travel on
// a low-bed, its internals (trays, beds, distributors) are welded in place up
// the shell rather than on a bench, and in hydrogen / high-pressure service the
// small connections are self-reinforced forgings (SRNs) — a one-piece forging
// from shell to raised face instead of a pipe neck with an RF pad.
//
// Those three items are carried here as an explicit adder on top of the
// take-off cost, so the approved lump sum can be apportioned on a basis that
// shows the vertical premium instead of hiding it in a flat BHD/kg figure.
// The adder is a distribution weight, not a second cost — the take-off itself
// is unchanged and the approved group total is still met exactly.
//
// The rates below are planning assumptions. Replace them with the workshop's
// own quotes and every tag re-weights automatically.
// ---------------------------------------------------------------------------

import type { BomItem } from "./bom";
import type { Equipment, RateBook } from "./types";

export const ORIENTATION_RATES = {
  /** transport saddle / cradle for a vertical unit — BHD per kg of equipment */
  saddlePerKg: 0.035,
  /** minimum fabrication charge for one saddle or cradle, BHD */
  saddleMin: 450,
  /** shop manhours to weld one internal (tray, bed, distributor) in place */
  internalMhr: 8,
  /** premium of one SRN forging over a pipe neck + flange + RF pad, BHD */
  srnPremium: 250,
};

export interface OrientationCost {
  orientation: "Vertical" | "Horizontal";
  weightKg: number;
  /** transport saddles / cradles (vertical only) */
  saddles: number;
  /** internals welded in the shop (vertical only) */
  internals: number;
  /** self-reinforced nozzles from the H2 / pressure check (all units) */
  srnNozzles: number;
  saddleCost: number;
  internalsCost: number;
  srnCost: number;
  /** saddle + internals + SRN, BHD */
  adders: number;
}

const INTERNAL = /tray|bed|packing|distributor/i;
const SRN = /SRN nozzle/i;

/**
 * Orientation adders for one equipment, from its own BOM.
 *
 * Saddles and internals welding are a vertical-only charge. The SRN count is
 * taken from the nozzle check for every unit, because it is driven by hydrogen
 * service and design pressure rather than by orientation — it simply lands
 * mostly on the columns and the vertical treaters/driers.
 */
export function orientationCost(
  eq: Equipment,
  items: BomItem[],
  rates: RateBook,
): OrientationCost {
  const vertical = eq.orientation === "Vertical";
  const weightKg = items.reduce((a, i) => a + i.weight, 0);

  const saddles = vertical ? 1 : 0;
  const internals = vertical
    ? items.filter((i) => INTERNAL.test(i.partLabel)).reduce((a, i) => a + i.qty, 0)
    : 0;
  const srnNozzles = items.filter((i) => SRN.test(i.partLabel)).reduce((a, i) => a + i.qty, 0);

  const saddleCost = vertical
    ? Math.max(ORIENTATION_RATES.saddleMin, weightKg * ORIENTATION_RATES.saddlePerKg)
    : 0;
  const internalsCost =
    internals * ORIENTATION_RATES.internalMhr * rates.weld.shopRate;
  const srnCost = srnNozzles * ORIENTATION_RATES.srnPremium;

  return {
    orientation: vertical ? "Vertical" : "Horizontal",
    weightKg,
    saddles,
    internals,
    srnNozzles,
    saddleCost,
    internalsCost,
    srnCost,
    adders: saddleCost + internalsCost + srnCost,
  };
}
