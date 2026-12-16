"use client";

// A pill behind a nav's links that slides to the link marked aria-current="page" (or whatever `activeSelector`
// matches, e.g. the selected tab) whenever `activeKey` changes.
// The active link keeps its own background until the pill is placed (the nav gets data-pill="ready"; see
// globals.css), so server-rendered HTML looks right before JavaScript runs. Render the returned ref on an
// absolutely positioned element inside the nav, and give the nav `relative`.

import { useEffect, useRef, type RefObject } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";

export function useNavPill(nav: RefObject<HTMLElement | null>, activeKey: string, activeSelector = '[aria-current="page"]') {
  const pill = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  const boxOf = (el: HTMLElement) => ({ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight });

  useGSAP(
    () => {
      const n = nav.current;
      const p = pill.current;
      if (!n || !p) return;
      const active = n.querySelector<HTMLElement>(activeSelector);
      if (!active) {
        gsap.to(p, { autoAlpha: 0, duration: 0.2 });
        return;
      }
      if (!placed.current || prefersReducedMotion()) {
        gsap.set(p, { ...boxOf(active), autoAlpha: 1 });
        placed.current = true;
        n.dataset.pill = "ready";
      } else {
        gsap.to(p, { ...boxOf(active), autoAlpha: 1, duration: 0.45, ease: "power3.inOut", overwrite: true });
      }
    },
    { dependencies: [activeKey], scope: nav },
  );

  // Link sizes change when fonts load or the layout reflows: snap the pill back onto the active link.
  useEffect(() => {
    const n = nav.current;
    if (!n) return;
    const snap = () => {
      const active = n.querySelector<HTMLElement>(activeSelector);
      if (active && pill.current && placed.current) gsap.set(pill.current, boxOf(active));
    };
    const observer = new ResizeObserver(snap);
    observer.observe(n);
    return () => observer.disconnect();
  }, [nav, activeSelector]);

  return pill;
}
