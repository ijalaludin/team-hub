"use client";

import Link from "next/link";
import { useRef } from "react";
import { usePathname } from "next/navigation";
import { CircleHelp, LogOut } from "lucide-react";
import { RAIL_NAV, isActive } from "./nav";
import { ThemeToggle } from "./ThemeToggle";
import { useNavPill } from "./useNavPill";
import { signOutAction } from "@/server/auth/actions";

export function SideRail({ chestCount }: { chestCount: number }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  const pill = useNavPill(nav, pathname);

  return (
    <aside data-reveal="left" className="sticky top-6 hidden h-[calc(100dvh-3rem)] max-h-[860px] flex-col items-center gap-4 lg:flex">
      <ThemeToggle />

      <nav ref={nav} aria-label="Sections" className="relative mt-6 flex flex-col gap-1 rounded-full bg-surface p-1.5">
        <span ref={pill} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 rounded-full bg-inverse" />
        {RAIL_NAV.map(({ href, label, icon: Icon, soon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={soon ? `${label}, coming soon` : href === "/collection" && chestCount > 0 ? `${label}, ${chestCount} to open` : label}
              title={soon ? `${label} (coming soon)` : label}
              aria-current={active ? "page" : undefined}
              className={`relative grid size-10 place-items-center rounded-full transition-colors ${
                active ? "bg-inverse text-inverse-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <Icon className="size-[18px]" strokeWidth={1.75} />
              {href === "/collection" && chestCount > 0 && (
                <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-lime-strong ring-2 ring-surface" aria-hidden="true" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-1 rounded-full bg-surface p-1.5">
        <button type="button" aria-label="Help" title="Help" className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink">
          <CircleHelp className="size-[18px]" strokeWidth={1.75} />
        </button>
        <form action={signOutAction}>
          <button type="submit" aria-label="Sign out" title="Sign out" className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink">
            <LogOut className="size-[18px]" strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </aside>
  );
}
