// A coworker sticker card: white die-cut edge, rarity-coloured frame, the character art (or a placeholder until
// art is added), name and tagline. Missing cards show as a dark silhouette. No hooks, so server pages can use it.
// The sticker is white paper in both themes, so its colours are fixed rather than theme tokens.
import { RARITY_LABEL, type Card } from "@/lib/types";
import { FOIL, RARITY_STYLE } from "@/components/collection/rarity";

function Placeholder({ color, unknown }: { color: string; unknown?: boolean }) {
  // Head-and-shoulders silhouette with a "?" face.
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
      <circle cx="50" cy="38" r="19" fill={color} opacity={unknown ? 0.8 : 0.9} />
      <path d="M16 96c2-20 16-32 34-32s32 12 34 32z" fill={color} opacity={unknown ? 0.8 : 0.9} />
      <text x="50" y="46" textAnchor="middle" fontSize="22" fontWeight="700" fill="#fff" opacity="0.95">
        ?
      </text>
    </svg>
  );
}

export function CardSticker({
  card,
  owned = 1,
  size = "md",
  tilt = 0,
}: {
  card: Card;
  owned?: number; // 0 = not collected yet
  size?: "md" | "lg";
  tilt?: number; // degrees, for a hand-placed sticker look
}) {
  const r = RARITY_STYLE[card.rarity];
  const missing = owned === 0;
  const lg = size === "lg";
  return (
    <figure
      className={`relative rounded-[22px] bg-white p-1.5 ${missing ? "opacity-55 shadow-none" : "shadow-[0_6px_18px_rgb(0_0_0/0.14)]"} ${lg ? "w-56" : "w-full"}`}
      style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}
    >
      <div
        className={`relative overflow-hidden rounded-[17px] ring-2 ${missing ? "bg-[#ebeced] ring-[#d9dbde]" : `${r.soft} ${r.ring}`} ${
          !missing && FOIL[card.rarity] ? "foil" : ""
        }`}
      >
        <div className={`relative aspect-square ${missing ? "grayscale" : ""}`}>
          {card.imagePath && !missing ? (
            // eslint-disable-next-line @next/next/no-img-element -- art is a plain file in public/cards
            <img src={card.imagePath} alt={card.name} className="size-full object-contain p-2" draggable={false} />
          ) : (
            <Placeholder color={missing ? "#1b1d20" : r.glow} unknown={missing} />
          )}
          {owned > 1 && (
            <span className="absolute right-2 top-2 rounded-full bg-inverse px-2 py-0.5 text-xs font-semibold tabular-nums text-inverse-ink">
              ×{owned}
            </span>
          )}
        </div>
        <figcaption className={`px-3 pb-3 pt-1 ${lg ? "pb-4" : ""}`}>
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide ${missing ? "text-muted" : r.text}`}>
            <span className={`size-1.5 rounded-full ${missing ? "bg-muted" : r.bg}`} aria-hidden="true" />
            {RARITY_LABEL[card.rarity]}
          </span>
          <span className={`mt-0.5 block truncate font-semibold text-[#141516] ${lg ? "text-lg" : "text-[15px]"}`}>
            {missing ? "Not found yet" : card.name}
          </span>
          <span className="block truncate text-xs text-[#4a4e54]">{missing ? card.series : card.title}</span>
          {lg && !missing && <span className="mt-2 block text-xs italic leading-snug text-[#4a4e54]">{card.flavor}</span>}
        </figcaption>
      </div>
    </figure>
  );
}
