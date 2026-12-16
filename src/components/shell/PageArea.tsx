"use client";

// The page area of the shell. While a slow page change is pending it shows a skeleton of the destination in
// place of the old page; the shell around it stays clickable. The real page replaces it the moment it lands.
import { useSyncExternalStore } from "react";
import { IDLE, navStore } from "@/components/shell/navState";
import { PageSkeleton } from "@/components/shell/PageSkeleton";

export function PageArea({ children }: { children: React.ReactNode }) {
  const nav = useSyncExternalStore(navStore.subscribe, navStore.get, () => IDLE);
  return (
    <>
      {nav.loading && <PageSkeleton path={nav.target} />}
      <div hidden={nav.loading}>{children}</div>
    </>
  );
}
