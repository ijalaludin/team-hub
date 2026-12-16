"use client";

// Unopened chests and the opening moment. Two looks: "list" (Collection page: every chest) and "feature"
// (Overview card: the next chest, large, with one Open button). Opening asks the server to roll (openChestAction), shaking the chest
// while it waits; then the lid pops and the cards flip in with a glow in their rarity colour. The whole thing
// stays under ~2 s and a click skips to the end. Reduced motion: no shake or flips, just fades.
// Always rendered (even with no chests left), so the open dialog survives the page refreshing behind it.
// The dialog is portalled to <body>: inside a revealing Card it would be hidden (opacity) or mispositioned
// (transform makes position: fixed relative to the card) whenever that card animates.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Gift, Loader2, X } from "lucide-react";
import { openChestAction } from "@/app/(app)/collection/actions";
import { CardSticker } from "@/components/collection/CardSticker";
import { ChestArt } from "@/components/collection/ChestArt";
import { RARITY_STYLE } from "@/components/collection/rarity";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import type { Card } from "@/lib/types";
import type { ChestView } from "@/server/services/rewards";

type Active = { chest: ChestView; cards: Card[] | null; error: string | null };

export function ChestOpener({ chests, variant = "list" }: { chests: ChestView[]; variant?: "list" | "feature" }) {
  const [active, setActive] = useState<Active | null>(null);
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const shake = useRef<gsap.core.Tween | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  async function open(chest: ChestView) {
    if (busy) return;
    setBusy(true);
    setActive({ chest, cards: null, error: null });
    try {
      const result = await openChestAction(chest.id);
      setActive(result.ok ? { chest, cards: result.cards, error: null } : { chest, cards: null, error: result.error });
    } catch {
      setActive({ chest, cards: null, error: "Couldn't open the chest. Try again." });
    } finally {
      setBusy(false);
    }
  }

  // While waiting for the server: shake.
  useEffect(() => {
    const root = dialog.current;
    if (!active || active.cards || active.error || !root || prefersReducedMotion()) return;
    const chest = root.querySelector("[data-chest]");
    shake.current = gsap.to(chest, { rotation: 4, duration: 0.07, yoyo: true, repeat: -1, ease: "sine.inOut", transformOrigin: "50% 90%" });
    return () => {
      shake.current?.kill();
      gsap.set(chest, { rotation: 0 });
    };
  }, [active]);

  // Result in: pop the lid, then reveal the cards.
  useEffect(() => {
    const root = dialog.current;
    if (!active?.cards || !root) return;
    const reduced = prefersReducedMotion();
    const chest = root.querySelector("[data-chest]");
    const lid = root.querySelector("[data-chest] [data-lid]");
    const glow = root.querySelector("[data-glow]");
    const cards = root.querySelectorAll("[data-card]");
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ onComplete: () => closeBtn.current?.focus() });
      if (reduced) {
        t.to(chest, { autoAlpha: 0, duration: 0.2 }).fromTo(cards, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, stagger: 0.1 });
      } else {
        t.to(lid, { y: -26, rotation: -18, autoAlpha: 0, duration: 0.35, ease: "back.in(2)" })
          .fromTo(glow, { scale: 0.3, autoAlpha: 0 }, { scale: 1.6, autoAlpha: 1, duration: 0.35, ease: "power2.out" }, "<0.15")
          .to(chest, { autoAlpha: 0, scale: 0.85, y: 30, duration: 0.3, ease: "power2.in" }, "<")
          .fromTo(
            cards,
            { autoAlpha: 0, y: 40, scale: 0.7, rotationY: 90 },
            { autoAlpha: 1, y: 0, scale: 1, rotationY: 0, duration: 0.5, ease: "back.out(1.6)", stagger: 0.18 },
            "<0.1",
          )
          .to(glow, { autoAlpha: 0.55, duration: 0.4 }, "<0.2");
      }
      tl.current = t;
    }, root);
    return () => ctx.revert();
  }, [active?.cards]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape closes once the cards are shown; focus the dialog while it is open.
  useEffect(() => {
    if (!active) return;
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setActive(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, busy]);

  const best = active?.cards?.reduce<Card | null>(
    (a, c) => (!a || ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"].indexOf(c.rarity) > ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"].indexOf(a.rarity) ? c : a),
    null,
  );

  return (
    <>
      {variant === "feature" ? (
        <div className="flex flex-col items-center gap-1 py-2 text-center">
          <div className={`relative grid w-full place-items-center rounded-[24px] py-6 ${chests[0] ? "bg-surface-2" : "bg-surface-2/60"}`}>
            {chests[0] && (
              <span aria-hidden="true" className="pointer-events-none absolute size-40 rounded-full bg-lime/50 blur-3xl" />
            )}
            <ChestArt tier={chests[0]?.tier ?? "WOODEN"} className={`relative w-44 ${chests[0] ? "chest-idle" : "opacity-35 grayscale"}`} />
          </div>
          {chests[0] ? (
            <>
              <p className="mt-4 text-xl font-semibold tracking-tight">
                {chests.length === 1 ? "A chest to open" : `${chests.length} chests to open`}
              </p>
              <p className="text-sm text-ink-2">
                {chests[0].label}
                {chests[0].task && ` from ${chests[0].task.code}`} · {chests[0].cardCount === 1 ? "1 card" : `${chests[0].cardCount} cards`}
              </p>
              <button
                type="button"
                onClick={() => open(chests[0])}
                disabled={busy}
                className="mt-4 flex h-12 items-center gap-2 rounded-full bg-lime px-6 text-[15px] font-semibold text-lime-ink hover:bg-lime-strong disabled:opacity-60"
              >
                <Gift className="size-5" strokeWidth={2} aria-hidden="true" />
                Open chest
              </button>
            </>
          ) : (
            <>
              <p className="mt-4 text-xl font-semibold tracking-tight">No chests to open</p>
              <p className="max-w-xs text-sm text-ink-2">Finish a task assigned to you to earn one. Higher priority, better chest.</p>
            </>
          )}
        </div>
      ) : chests.length === 0 ? (
        <div className="rounded-[20px] bg-surface-2 px-5 py-8 text-center">
          <p className="text-[15px] font-medium">No chests to open</p>
          <p className="mt-1 text-sm text-ink-2">Finish a task assigned to you to earn one. Higher priority, better chest.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {chests.map((c) => (
            <li key={c.id} className="flex items-center gap-4 rounded-[20px] bg-surface-2 p-4">
              <ChestArt tier={c.tier} className="w-20 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{c.label}</p>
                <p className="truncate text-sm text-ink-2">
                  {c.task ? `${c.task.code} · ${c.task.title}` : "From a finished task"}
                </p>
                <p className="text-xs text-muted">
                  {c.cardCount === 1 ? "1 card" : `${c.cardCount} cards`} · earned {c.awardedLabel}
                </p>
                <button
                  type="button"
                  onClick={() => open(c)}
                  disabled={busy}
                  className="mt-2.5 flex h-9 items-center gap-1.5 rounded-full bg-lime px-4 text-sm font-semibold text-lime-ink hover:bg-lime-strong disabled:opacity-60"
                >
                  <Gift className="size-4" strokeWidth={2} aria-hidden="true" />
                  Open
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {active &&
        createPortal(
        <div
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby="chest-title"
          tabIndex={-1}
          data-lenis-prevent
          onClick={() => tl.current?.progress(1)}
          className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-[rgb(10_12_14/0.72)] p-4 outline-none backdrop-blur-sm"
        >
          <div className="flex w-full max-w-xl flex-col items-center gap-6 py-8 text-center text-white">
            <h2 id="chest-title" className="text-2xl font-semibold tracking-tight">
              {active.error ? "Chest not opened" : active.cards ? (best ? `${active.chest.label}: ${best.name}!` : active.chest.label) : `Opening your ${active.chest.label.toLowerCase()}…`}
            </h2>

            <div className="relative grid min-h-64 w-full place-items-center [perspective:900px]">
              <span
                data-glow
                aria-hidden="true"
                className="pointer-events-none absolute size-56 rounded-full opacity-0 blur-3xl"
                style={{ background: best ? RARITY_STYLE[best.rarity].glow : "white" }}
              />
              <div data-chest className="absolute w-48">
                <ChestArt tier={active.chest.tier} className="w-full" />
              </div>
              {active.cards && (
                <ul className="relative flex flex-wrap items-start justify-center gap-6">
                  {active.cards.map((card, i) => (
                    <li key={`${card.id}-${i}`} data-card className="opacity-0" style={{ transformStyle: "preserve-3d" }}>
                      <CardSticker card={card} size="lg" tilt={active.cards!.length > 1 ? (i % 2 ? 3 : -3) : 0} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {active.error && <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{active.error}</p>}
            {!active.cards && !active.error && (
              <p className="flex items-center gap-2 text-sm text-white/80" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Rolling your cards…
              </p>
            )}
            {(active.cards || active.error) && (
              <button
                ref={closeBtn}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActive(null);
                }}
                className="flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#141516] hover:bg-white/90"
              >
                {active.cards ? "Add to collection" : <><X className="size-4" aria-hidden="true" /> Close</>}
              </button>
            )}
            {active.cards && <p className="text-xs text-white/60">Click anywhere to skip the animation.</p>}
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
