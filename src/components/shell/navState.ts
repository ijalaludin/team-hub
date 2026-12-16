// Shared between the loading bar (NavigationOverlay) and the page area (PageArea): whether a page change is
// taking long enough to show the skeleton, and where it is going. A tiny store, read with useSyncExternalStore.

export type NavState = { loading: boolean; target: string };

export const IDLE: NavState = { loading: false, target: "/" };

let state = IDLE;
const listeners = new Set<() => void>();

export const navStore = {
  get: () => state,
  set(next: NavState) {
    state = next;
    for (const l of listeners) l();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
