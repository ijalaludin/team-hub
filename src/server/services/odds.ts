// Chest odds and card rolls, kept free of data access so they can be tested on their own
// (node --experimental-strip-types). Only type imports from @/lib/types: they are erased when run that way.
import type { Card, ChestTier, Priority, Rarity } from "@/lib/types";

// Same order as RARITIES in @/lib/types (a value import would break running this file directly).
const RARITIES: readonly Rarity[] = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"];

/** Weights per 1000 for COMMON, UNCOMMON, RARE, EPIC, LEGENDARY. */
type Weights = readonly [number, number, number, number, number];
interface Odds {
  tier: ChestTier;
  cards: number;
  weights: Weights;
  rarePlus: boolean; // at least one Rare or better
}

export const ODDS: Record<Priority, Odds> = {
  LOW: { tier: "WOODEN", cards: 1, weights: [700, 220, 70, 10, 0], rarePlus: false },
  MEDIUM: { tier: "WOODEN", cards: 1, weights: [600, 270, 100, 25, 5], rarePlus: false },
  HIGH: { tier: "SILVER", cards: 2, weights: [450, 320, 160, 55, 15], rarePlus: false },
  URGENT: { tier: "GOLD", cards: 2, weights: [300, 350, 240, 85, 25], rarePlus: true },
};

/** Every PITY-th chest in a row without an Epic or better guarantees one. */
export const PITY = 10;

export const rank = (r: Rarity) => RARITIES.indexOf(r);

/** rng(n) returns a whole number in [0, n). */
export type Rng = (n: number) => number;

function pickRarity(weights: Weights, min: Rarity, rng: Rng): Rarity {
  const allowed = RARITIES.map((r, i) => (i >= rank(min) ? weights[i] : 0));
  const total = allowed.reduce((a, b) => a + b, 0);
  let roll = rng(total);
  for (let i = 0; i < RARITIES.length; i++) {
    if (roll < allowed[i]) return RARITIES[i];
    roll -= allowed[i];
  }
  return RARITIES[RARITIES.length - 1];
}

/** Rolls the rarities for one chest, then a card of each rarity. Pure apart from rng, so it can be tested. */
export function rollCards(priority: Priority, pityDue: boolean, catalog: Card[], rng: Rng): Card[] {
  const odds = ODDS[priority];
  const rarities = Array.from({ length: odds.cards }, () => pickRarity(odds.weights, "COMMON", rng));
  const last = rarities.length - 1;
  if (odds.rarePlus && !rarities.some((r) => rank(r) >= rank("RARE"))) rarities[last] = pickRarity(odds.weights, "RARE", rng);
  if (pityDue && !rarities.some((r) => rank(r) >= rank("EPIC"))) rarities[last] = pickRarity(odds.weights, "EPIC", rng);
  return rarities.map((r) => {
    // Fall back to the nearest rarity below if the catalog has none of this one (check-mock prevents it).
    for (let i = rank(r); i >= 0; i--) {
      const pool = catalog.filter((c) => c.rarity === RARITIES[i]);
      if (pool.length) return pool[rng(pool.length)];
    }
    return catalog[rng(catalog.length)];
  });
}
