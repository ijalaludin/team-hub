"use client";

// Loading feedback for page changes. Starts when an in-app link is clicked (or on back/forward) and ends when
// the URL changes. Nothing shows unless the page hasn't arrived after SHOW_AFTER ms, so fast navigations (most
// of them in production) show nothing. Then a thin bar runs along the top edge (kept MIN_VISIBLE ms so it
// doesn't flicker) and PageArea swaps the old page for a skeleton of the new one (gone as soon as it lands).
// Not Next.js loading.tsx: once its fallback shows, React holds the real page back ~300 ms, slowing fast pages.
// Forms have their own pending states (Sign in, Create task, Invite), so they don't trigger this.
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { navStore } from "@/components/shell/navState";

const SHOW_AFTER = 150;
const MIN_VISIBLE = 300;
const GIVE_UP = 15_000; // never leave the skeleton up if a navigation fails silently

export function NavigationOverlay() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [visible, setVisible] = useState(false);
  const timers = useRef<{ show?: number; hide?: number; giveUp?: number }>({});
  const shownAt = useRef(0);
  const pending = useRef(false);
  const target = useRef("/");
  const stopRef = useRef<() => void>(() => {});
  const shown = useRef(""); // path + query of the page on screen

  // Begin listening for navigations.
  useEffect(() => {
    const t = timers.current;
    const start = (to: string) => {
      target.current = to;
      if (pending.current) {
        // Clicked somewhere else mid-load: the skeleton follows the new destination.
        if (navStore.get().loading) navStore.set({ loading: true, target: to });
        return;
      }
      pending.current = true;
      window.clearTimeout(t.hide);
      t.show = window.setTimeout(() => {
        shownAt.current = performance.now();
        setVisible(true);
        navStore.set({ loading: true, target: target.current });
      }, SHOW_AFTER);
      t.giveUp = window.setTimeout(stop, GIVE_UP);
    };
    const stop = () => {
      pending.current = false;
      window.clearTimeout(t.show);
      window.clearTimeout(t.giveUp);
      navStore.set({ loading: false, target: target.current }); // the page shows at once; only the bar lingers
      const left = MIN_VISIBLE - (performance.now() - shownAt.current);
      t.hide = window.setTimeout(() => setVisible(false), Math.max(0, left));
    };
    stopRef.current = stop;

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab/window etc.
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same page (or only a #hash change): nothing will load.
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      start(url.pathname);
    };
    // Back/forward, but also following a #hash link fires popstate: only a different page will load.
    const onPop = () => {
      if (window.location.pathname + window.location.search === shown.current) return;
      start(window.location.pathname);
    };

    document.addEventListener("click", onClick);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onPop);
      window.clearTimeout(t.show);
      window.clearTimeout(t.hide);
      window.clearTimeout(t.giveUp);
      navStore.set({ loading: false, target: target.current });
    };
  }, []);

  // The URL changed: the new page has arrived.
  useEffect(() => {
    shown.current = pathname + (search ? `?${search}` : "");
    if (pending.current) stopRef.current();
  }, [pathname, search]);

  // A thin bar along the top edge only: it never covers the page, so everything stays clickable.
  // The page area itself shows a skeleton meanwhile (PageArea).
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <span
        className={`block h-full w-1/3 rounded-full bg-[var(--forest-1)] ${
          visible ? "animate-[nav-progress_1.1s_ease-in-out_infinite] motion-reduce:w-full motion-reduce:animate-none" : ""
        }`}
      />
    </div>
  );
}
