"use client";

// The task page's top-level tabs: Task (the overview) and Plan (the plan files, full width). The
// panels are rendered on the server and passed in; this only switches between them. The URL hash keeps the
// choice (#plan; anything else is the Task tab, so #progress still works), and `initial`
// covers redirects after saving, which drop the hash. Switching animates: the highlight slides to the chosen
// tab (the top bar's pill) and the new panel slides in from that side. Reduced motion: the highlight jumps and
// the panel only fades.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavPill } from "@/components/shell/useNavPill";
import { gsap, prefersReducedMotion, ScrollTrigger, useGSAP } from "@/lib/gsap";

export interface TaskTab {
  id: "task" | "plan";
  label: string;
  badge?: ReactNode;
  content: ReactNode;
}

const fromHash = (hash: string): TaskTab["id"] | null =>
  hash === "#plan" ? "plan" : hash ? "task" : null;

export function TaskTabs({ tabs, initial = "task" }: { tabs: TaskTab[]; initial?: TaskTab["id"] }) {
  const [tab, setTab] = useState<TaskTab["id"]>(initial);
  const refs = useRef<Partial<Record<TaskTab["id"], HTMLButtonElement | null>>>({});
  const list = useRef<HTMLDivElement>(null);
  const panels = useRef<HTMLDivElement>(null);
  const pill = useNavPill(list, tab, '[aria-selected="true"]');
  const previous = useRef<TaskTab["id"] | null>(null);

  useEffect(() => {
    // On load an empty hash keeps `initial`; afterwards (back/forward) an empty hash means the Task tab.
    const next = fromHash(window.location.hash);
    if (next) setTab(next);
    const onHash = () => setTab(fromHash(window.location.hash) ?? "task");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Panel entrance on every switch (not on load), then re-measure scroll reveals that were set up while their
  // panel was hidden, so they show.
  useGSAP(
    () => {
      const from = previous.current;
      previous.current = tab;
      const id = requestAnimationFrame(() => ScrollTrigger.refresh());
      const panel = panels.current?.querySelector<HTMLElement>(`#panel-${tab}`);
      if (from && from !== tab && panel) {
        const ids = tabs.map((t) => t.id);
        const dir = ids.indexOf(tab) > ids.indexOf(from) ? 1 : -1;
        const reduced = prefersReducedMotion();
        gsap.fromTo(
          panel,
          { autoAlpha: 0, x: reduced ? 0 : 24 * dir },
          { autoAlpha: 1, x: 0, duration: reduced ? 0.15 : 0.3, ease: "power3.out", clearProps: "opacity,visibility,transform" },
        );
      }
      return () => cancelAnimationFrame(id);
    },
    { dependencies: [tab], scope: panels },
  );

  function choose(next: TaskTab["id"], focus = false) {
    setTab(next);
    const hash = next === "task" ? "" : `#${next}`;
    history.replaceState(history.state, "", `${window.location.pathname}${window.location.search}${hash}`);
    if (focus) refs.current[next]?.focus();
  }

  function onKey(e: React.KeyboardEvent) {
    const ids = tabs.map((t) => t.id);
    const i = ids.indexOf(tab);
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (i + 1) % ids.length;
    else if (e.key === "ArrowLeft") next = (i + ids.length - 1) % ids.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = ids.length - 1;
    if (next === null) return;
    e.preventDefault();
    choose(ids[next], true);
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        ref={list}
        role="tablist"
        aria-label="Task views"
        onKeyDown={onKey}
        className="relative flex gap-1 overflow-x-auto rounded-full bg-surface p-1 sm:w-fit"
      >
        <span ref={pill} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 rounded-full bg-inverse" />
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={active}
              aria-controls={`panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => choose(t.id)}
              className={`flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold ${
                active ? "bg-inverse text-inverse-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              {t.label}
              {t.badge}
            </button>
          );
        })}
      </div>
      <div ref={panels} className="overflow-x-clip">
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={tab !== t.id} tabIndex={-1} className="outline-none">
          {t.content}
        </div>
      ))}
      </div>
    </div>
  );
}
