"use client";

// Every catalog card: collected ones in full with a ×count, missing ones as silhouettes. Filters stay local.
import { useState } from "react";
import { CardSticker } from "@/components/collection/CardSticker";
import { RARITY_STYLE } from "@/components/collection/rarity";
import { RARITIES, RARITY_LABEL, type Rarity } from "@/lib/types";
import type { AlbumCard } from "@/server/services/rewards";

type Show = "all" | "owned" | "missing";

export function CollectionAlbum({ album, series }: { album: AlbumCard[]; series: string[] }) {
  const [rarity, setRarity] = useState<Rarity | "ALL">("ALL");
  const [set, setSet] = useState<string>("ALL");
  const [show, setShow] = useState<Show>("all");
  const visible = album.filter(
    (c) =>
      (rarity === "ALL" || c.rarity === rarity) &&
      (set === "ALL" || c.series === set) &&
      (show === "all" || (show === "owned" ? c.owned > 0 : c.owned === 0)),
  );
  const chip = (on: boolean) =>
    `flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium ${on ? "bg-inverse text-inverse-ink" : "bg-surface-2 text-ink-2 hover:text-ink"}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={rarity === "ALL"} onClick={() => setRarity("ALL")} className={chip(rarity === "ALL")}>
          All rarities
        </button>
        {RARITIES.map((r) => (
          <button key={r} type="button" aria-pressed={rarity === r} onClick={() => setRarity(r)} className={chip(rarity === r)}>
            <span className={`size-2 rounded-full ${RARITY_STYLE[r].bg}`} aria-hidden="true" />
            {RARITY_LABEL[r]}
          </button>
        ))}
        <span className="mx-1 h-6 w-px bg-line" aria-hidden="true" />
        {(["all", "owned", "missing"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={show === s} onClick={() => setShow(s)} className={chip(show === s)}>
            {s === "all" ? "Everything" : s === "owned" ? "Collected" : "Missing"}
          </button>
        ))}
        {series.length > 1 && (
          <select
            aria-label="Series"
            value={set}
            onChange={(e) => setSet(e.target.value)}
            className="h-9 rounded-full border border-line bg-surface px-3 text-sm"
          >
            <option value="ALL">All series</option>
            {series.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        <p className="ml-auto text-sm text-muted" aria-live="polite">
          {visible.length} of {album.length} cards
        </p>
      </div>
      {visible.length === 0 ? (
        <p className="rounded-[20px] bg-surface-2 px-5 py-10 text-center text-sm text-ink-2">No cards match these filters.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          {visible.map((c) => (
            <li key={c.id}>
              <CardSticker card={c} owned={c.owned} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
