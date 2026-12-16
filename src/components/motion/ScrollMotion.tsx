"use client";

// Scroll-driven motion, set up with data attributes so the marked components can stay server components:
//   data-reveal[="up"|"down"|"left"|"right"]  fades in when scrolled into view, moving in from that side
//                                             (default "up"); in-view elements reveal together, staggered
//   data-stagger[=direction]                  its direct children reveal one after another when it enters view
//   data-count="<n>"                          counts up from 0 to n when scrolled into view
//   data-grow                                 scales in from its left edge when scrolled into view (bars)
// Each ScrollMotion handles only the marked elements whose nearest [data-motion] is its own root, so a page's
// wrapper and the persistent shell's wrapper can nest without animating each other's elements.
// Marked elements are hidden by CSS until this wrapper is set up (data-motion-ready; globals.css), so nothing
// flashes before hydration and elements React mounts later are not hidden.
// Under prefers-reduced-motion only fades and count-ups play: no movement or scaling.

import { useRef } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

const START = "top 92%";
const DISTANCE = 16;
// Content is often on screen within ~50 ms of a click (production); entrances must not hold it back.
// Keep each one short, and cap a wave's total stagger so long pages don't trickle in.
const MAX_WAVE = 0.2; // seconds from the first to the last element of a wave
const each = (count: number, step: number) => Math.min(step, MAX_WAVE / Math.max(1, count - 1));

function offset(direction: string | undefined, full: boolean) {
  if (!full) return { x: 0, y: 0 };
  switch (direction) {
    case "down": return { x: 0, y: -DISTANCE };
    case "left": return { x: -DISTANCE, y: 0 };
    case "right": return { x: DISTANCE, y: 0 };
    default: return { x: 0, y: DISTANCE };
  }
}

export function ScrollMotion({ children, className }: { children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const own = <T extends HTMLElement>(sel: string) =>
        Array.from(el.querySelectorAll<T>(sel)).filter((n) => n.closest("[data-motion]") === el);
      const mm = gsap.matchMedia();

      mm.add({ full: "(prefers-reduced-motion: no-preference)", reduced: "(prefers-reduced-motion: reduce)" }, (ctx) => {
        const full = Boolean(ctx.conditions?.full);
        const duration = full ? 0.4 : 0.25;

        // Single elements: everything entering view at the same moment reveals as one staggered wave.
        const reveals = own("[data-reveal]");
        for (const r of reveals) gsap.set(r, { autoAlpha: 0, ...offset(r.dataset.reveal, full) });
        ScrollTrigger.batch(reveals, {
          start: START,
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              autoAlpha: 1, x: 0, y: 0, duration, ease: "power3.out", stagger: each(batch.length, 0.05), overwrite: true,
              clearProps: "transform",
            }),
        });

        // Lists: children reveal in order once the list enters view.
        for (const list of own("[data-stagger]")) {
          const items = Array.from(list.children) as HTMLElement[];
          if (!items.length) continue;
          gsap.set(items, { autoAlpha: 0, ...offset(list.dataset.stagger, full) });
          gsap.to(items, {
            autoAlpha: 1, x: 0, y: 0, duration: full ? 0.35 : 0.2, ease: "power3.out", stagger: each(items.length, 0.03),
            clearProps: "transform",
            scrollTrigger: { trigger: list, start: START, once: true },
          });
        }

        for (const node of own("[data-count]")) {
          const end = Number(node.dataset.count);
          if (!Number.isFinite(end)) continue;
          const value = { n: 0 };
          node.textContent = "0";
          gsap.to(value, {
            n: end, duration: 0.8, ease: "power2.out",
            scrollTrigger: { trigger: node, start: START, once: true },
            onUpdate: () => { node.textContent = String(Math.round(value.n)); },
            onComplete: () => { node.textContent = String(end); },
          });
        }

        if (full) {
          for (const bar of own("[data-grow]")) {
            gsap.from(bar, {
              scaleX: 0, transformOrigin: "left center", duration: 0.6, ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: { trigger: bar, start: START, once: true },
            });
          }
        }
      });

      // GSAP now owns the visibility of what it found; lift the CSS guard for anything mounted later.
      el.dataset.motionReady = "";

      // Card heights settle after fonts and images load; re-measure trigger positions then.
      const refresh = () => ScrollTrigger.refresh();
      window.addEventListener("load", refresh);
      return () => {
        window.removeEventListener("load", refresh);
        delete el.dataset.motionReady;
        mm.revert();
      };
    },
    { scope: root },
  );

  return (
    <div ref={root} data-motion className={className}>
      {children}
    </div>
  );
}
