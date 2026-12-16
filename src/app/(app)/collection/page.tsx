import { ChestArt } from "@/components/collection/ChestArt";
import { ChestOpener } from "@/components/collection/ChestOpener";
import { CollectionAlbum } from "@/components/collection/CollectionAlbum";
import { RARITY_STYLE } from "@/components/collection/rarity";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { Card } from "@/components/ui/Card";
import { CHEST_LABEL, PRIORITIES, RARITY_LABEL } from "@/lib/types";
import { COLLECTION_ENABLED } from "@/lib/features";
import { getSessionUser } from "@/server/auth/session";
import { getCollection, ODDS, PITY, unopenedCount } from "@/server/services/rewards";

export const dynamic = "force-dynamic";

const PRIORITY_LABEL = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" } as const;

export default async function CollectionPage() {
  const user = await getSessionUser();
  if (!COLLECTION_ENABLED) return <ComingSoon waiting={unopenedCount(user.id)} />;
  const c = getCollection(user.id);
  const percent = c.total ? Math.round((c.collected / c.total) * 100) : 0;

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Collection</h1>
        <p className="mt-1 max-w-3xl text-[15px] text-ink-2 sm:text-base">
          Every task you finish earns a chest of coworker stickers. {c.unopened.length > 0 && `${c.unopened.length} waiting to be opened.`}
        </p>
      </header>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-ink-2">Collected</p>
            <p className="mt-1 text-[32px] font-semibold leading-none tabular-nums">
              <span data-count={c.collected}>{c.collected}</span>
              <span className="text-xl text-muted"> / {c.total}</span>
            </p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {c.byRarity.map((r) => (
              <li key={r.rarity} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-sm">
                <span className={`size-2 rounded-full ${RARITY_STYLE[r.rarity].bg}`} aria-hidden="true" />
                {RARITY_LABEL[r.rarity]}
                <span className="tabular-nums text-ink-2">
                  {r.owned}/{r.total}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <span className="mt-4 block h-2 overflow-hidden rounded-full track-striped" aria-hidden="true">
          <span data-grow className="block h-full rounded-full bg-[var(--forest-1)]" style={{ width: `${percent}%` }} />
        </span>
        <p className="mt-2 text-xs text-muted">
          {c.chestsOpened} {c.chestsOpened === 1 ? "chest" : "chests"} opened
        </p>
      </Card>

      <Card>
        <h2 className="text-xl font-semibold tracking-tight">Chests to open</h2>
        <div className="mt-4">
          <ChestOpener chests={c.unopened} />
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-semibold tracking-tight">Album</h2>
        <div className="mt-4">
          <CollectionAlbum album={c.album} series={c.series} />
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-semibold tracking-tight">How chests work</h2>
        <p className="mt-1 text-sm text-ink-2">
          When a task reaches Done, its assignee gets one chest (once per task). The task&apos;s priority decides the chest. Every {PITY}th chest
          in a row without an Epic or better is guaranteed one.
        </p>
        <div className="mt-4 overflow-x-auto" data-lenis-prevent>
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Priority</th>
                <th className="py-2 pr-4 font-medium">Chest</th>
                <th className="py-2 pr-4 font-medium">Cards</th>
                <th className="py-2 font-medium">Common / Uncommon / Rare / Epic / Legendary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {PRIORITIES.map((p) => (
                <tr key={p}>
                  <td className="py-2.5 pr-4 font-medium">{PRIORITY_LABEL[p]}</td>
                  <td className="py-2.5 pr-4">{CHEST_LABEL[ODDS[p].tier]}</td>
                  <td className="py-2.5 pr-4 tabular-nums">
                    {ODDS[p].cards}
                    {ODDS[p].rarePlus && <span className="text-ink-2">, one Rare or better</span>}
                  </td>
                  <td className="py-2.5 tabular-nums text-ink-2">{ODDS[p].weights.map((w) => `${w / 10}%`).join(" / ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </ScrollMotion>
  );
}

/** Shown while COLLECTION_ENABLED (src/lib/features.ts) is false. Chests earned meanwhile are kept. */
function ComingSoon({ waiting }: { waiting: number }) {
  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal>
        <h1 className="flex flex-wrap items-center gap-3 text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">
          Collection
          <span className="rounded-full bg-lime px-3 py-1 text-sm font-semibold uppercase tracking-wide text-lime-ink">Coming soon</span>
        </h1>
      </header>

      <Card>
        <div className="flex flex-col items-center gap-6 py-8 text-center sm:py-12">
          <div className="relative flex items-end justify-center gap-4">
            <span className="absolute inset-x-6 bottom-2 h-20 rounded-full bg-lime/40 blur-2xl" aria-hidden="true" />
            <ChestArt tier="WOODEN" className="relative w-20 opacity-80" />
            <ChestArt tier="GOLD" className="chest-idle relative w-36" />
            <ChestArt tier="SILVER" className="relative w-20 opacity-80" />
          </div>
          <div className="max-w-xl">
            <h2 className="text-2xl font-semibold tracking-tight">Chests and coworker stickers are on the way</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              Every task you finish will earn a chest. Open it to collect coworker sticker cards, from Common to Legendary. Higher
              priority tasks earn better chests.
            </p>
          </div>
          <p className="rounded-full bg-surface-2 px-4 py-2 text-sm font-medium">
            {waiting > 0
              ? `You've already earned ${waiting} ${waiting === 1 ? "chest" : "chests"}. ${waiting === 1 ? "It's" : "They're"} kept for you until launch.`
              : "Chests you earn before launch are kept for you."}
          </p>
        </div>
      </Card>
    </ScrollMotion>
  );
}
