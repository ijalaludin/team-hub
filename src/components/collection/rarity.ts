// Rarity and chest styling shared by the Collection components. Class names are written out in full so
// Tailwind finds them.
import type { ChestTier, Rarity } from "@/lib/types";

export const RARITY_STYLE: Record<Rarity, { text: string; bg: string; ring: string; soft: string; glow: string }> = {
  COMMON: { text: "text-rarity-common", bg: "bg-rarity-common", ring: "ring-rarity-common", soft: "bg-rarity-common/15", glow: "var(--rarity-common)" },
  UNCOMMON: { text: "text-rarity-uncommon", bg: "bg-rarity-uncommon", ring: "ring-rarity-uncommon", soft: "bg-rarity-uncommon/15", glow: "var(--rarity-uncommon)" },
  RARE: { text: "text-rarity-rare", bg: "bg-rarity-rare", ring: "ring-rarity-rare", soft: "bg-rarity-rare/15", glow: "var(--rarity-rare)" },
  EPIC: { text: "text-rarity-epic", bg: "bg-rarity-epic", ring: "ring-rarity-epic", soft: "bg-rarity-epic/15", glow: "var(--rarity-epic)" },
  LEGENDARY: { text: "text-rarity-legendary", bg: "bg-rarity-legendary", ring: "ring-rarity-legendary", soft: "bg-rarity-legendary/15", glow: "var(--rarity-legendary)" },
};

export const FOIL: Record<Rarity, boolean> = { COMMON: false, UNCOMMON: false, RARE: false, EPIC: true, LEGENDARY: true };

/** Body, lid and band colours of the drawn chest. */
export const CHEST_COLORS: Record<ChestTier, { body: string; lid: string; band: string }> = {
  WOODEN: { body: "#9a6234", lid: "#b5773f", band: "#5b3a1e" },
  SILVER: { body: "#9aa3ad", lid: "#c3cad1", band: "#5d6670" },
  GOLD: { body: "#d69a1d", lid: "#f0bd3a", band: "#8a5a07" },
};
