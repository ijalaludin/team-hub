// A drawn treasure chest in the tier's colours. data-lid lets the opener animate the lid on its own.
import type { ChestTier } from "@/lib/types";
import { CHEST_COLORS } from "@/components/collection/rarity";

export function ChestArt({ tier, className = "" }: { tier: ChestTier; className?: string }) {
  const c = CHEST_COLORS[tier];
  return (
    <svg viewBox="0 0 120 100" className={className} aria-hidden="true">
      <ellipse cx="60" cy="94" rx="46" ry="5" fill="#000" opacity="0.12" />
      <g data-body>
        <rect x="14" y="44" width="92" height="48" rx="6" fill={c.body} />
        <rect x="14" y="56" width="92" height="7" fill={c.band} opacity="0.55" />
        <rect x="26" y="44" width="8" height="48" fill={c.band} />
        <rect x="86" y="44" width="8" height="48" fill={c.band} />
      </g>
      <g data-lid style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
        <path d="M14 46V34c0-14 20-22 46-22s46 8 46 22v12z" fill={c.lid} />
        <rect x="26" y="16" width="8" height="30" fill={c.band} />
        <rect x="86" y="16" width="8" height="30" fill={c.band} />
        <rect x="52" y="36" width="16" height="18" rx="3" fill={c.band} />
        <circle cx="60" cy="45" r="3" fill={c.lid} />
      </g>
    </svg>
  );
}
