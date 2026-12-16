// Chests and coworker sticker cards (module: rewards). A task's assignee earns one chest the first time the task
// reaches DONE; its priority sets the tier and the odds. Cards are rolled on the server when the chest is opened
// and stored on it, so opening twice (or a forged request) never re-rolls.
import { randomInt } from "node:crypto";
import { addChest, getCard, getChest, getTask, listCards, listChests, updateChest } from "@/server/data/mock";
import { CHEST_LABEL, RARITIES, type Card, type Chest, type ChestTier, type Rarity, type Task, type User } from "@/lib/types";
import { ODDS, PITY, rank, rollCards } from "@/server/services/odds";

export { ODDS, PITY };

const stamp = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");

/** Called when a progress report moves a task to DONE. One chest per task, ever, for its assignee. */
export function awardChestForTask(task: Task, now = new Date()): Chest | null {
  if (!task.assigneeId) return null;
  if (listChests().some((c) => c.taskId === task.id)) return null;
  const chest: Chest = {
    id: `chest_${task.id}_${now.getTime().toString(36)}`,
    userId: task.assigneeId,
    taskId: task.id,
    tier: ODDS[task.priority].tier,
    priority: task.priority,
    awardedAt: stamp(now),
    openedAt: null,
    cardIds: [],
  };
  addChest(chest);
  return chest;
}

export const chestForTask = (taskId: string) => listChests().find((c) => c.taskId === taskId);

/** Whether this user's next chest must hold an Epic or better: the last PITY-1 opened ones had none. */
function pityDue(userId: string): boolean {
  const opened = listChests()
    .filter((c) => c.userId === userId && c.openedAt)
    .sort((a, b) => (a.openedAt ?? "").localeCompare(b.openedAt ?? ""));
  let dry = 0;
  for (let i = opened.length - 1; i >= 0; i--) {
    if (opened[i].cardIds.some((id) => rank(getCard(id)?.rarity ?? "COMMON") >= rank("EPIC"))) break;
    dry++;
  }
  return dry >= PITY - 1;
}

export type OpenResult = { ok: true; cards: Card[]; tier: ChestTier; alreadyOpen: boolean } | { ok: false; error: string };

export function openChest(user: User, chestId: string, now = new Date()): OpenResult {
  const chest = getChest(chestId);
  if (!chest || chest.userId !== user.id) return { ok: false, error: "That chest isn't yours to open." };
  if (chest.openedAt) {
    return { ok: true, cards: chest.cardIds.map(getCard).filter((c): c is Card => !!c), tier: chest.tier, alreadyOpen: true };
  }
  // No await between the check above and the write below, so two clicks can't both roll.
  const cards = rollCards(chest.priority, pityDue(user.id), listCards(), randomInt);
  updateChest(chest.id, { openedAt: stamp(now), cardIds: cards.map((c) => c.id) });
  return { ok: true, cards, tier: chest.tier, alreadyOpen: false };
}

// ---- Views ----

export interface ChestView {
  id: string;
  tier: ChestTier;
  label: string;
  cardCount: number;
  task: { code: string; title: string } | null;
  awardedLabel: string;
}

export interface AlbumCard extends Card {
  owned: number;
}

export interface Collection {
  unopened: ChestView[]; // oldest first
  album: AlbumCard[]; // catalog order
  series: string[];
  collected: number; // distinct cards owned
  total: number;
  byRarity: { rarity: Rarity; owned: number; total: number }[];
  chestsOpened: number;
}

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function toChestView(c: Chest): ChestView {
  const task = getTask(c.taskId);
  return {
    id: c.id,
    tier: c.tier,
    label: CHEST_LABEL[c.tier],
    cardCount: ODDS[c.priority].cards,
    task: task ? { code: task.code, title: task.title } : null,
    awardedLabel: dayFormat.format(new Date(c.awardedAt)),
  };
}

export function getCollection(userId: string): Collection {
  const mine = listChests().filter((c) => c.userId === userId);
  const counts = new Map<string, number>();
  for (const c of mine) for (const id of c.cardIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const catalog = listCards();
  const album = catalog.map((c) => ({ ...c, owned: counts.get(c.id) ?? 0 }));
  return {
    unopened: mine
      .filter((c) => !c.openedAt)
      .sort((a, b) => a.awardedAt.localeCompare(b.awardedAt))
      .map(toChestView),
    album,
    series: [...new Set(catalog.map((c) => c.series))],
    collected: album.filter((c) => c.owned > 0).length,
    total: catalog.length,
    byRarity: RARITIES.map((r) => ({
      rarity: r,
      owned: album.filter((c) => c.rarity === r && c.owned > 0).length,
      total: album.filter((c) => c.rarity === r).length,
    })),
    chestsOpened: mine.filter((c) => c.openedAt).length,
  };
}

export const unopenedCount = (userId: string) => listChests().filter((c) => c.userId === userId && !c.openedAt).length;

/** Distinct cards each user has collected, for the Team page. */
export function collectedByUser(): Map<string, number> {
  const sets = new Map<string, Set<string>>();
  for (const c of listChests()) {
    const set = sets.get(c.userId) ?? new Set<string>();
    for (const id of c.cardIds) set.add(id);
    sets.set(c.userId, set);
  }
  return new Map([...sets].map(([u, s]) => [u, s.size]));
}
