"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { usePathname } from "next/navigation";
import { Bell, CircleHelp, Search } from "lucide-react";
import { TOP_NAV, isActive } from "./nav";
import { ThemeToggle } from "./ThemeToggle";
import { useNavPill } from "./useNavPill";
import { AccountMenu } from "./AccountMenu";

interface Props {
  user: { name: string; email: string; roleLabel: string; isLead: boolean };
  attentionCount: number;
  chestCount: number;
}

export function TopBar({ user, attentionCount, chestCount }: Props) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  const pill = useNavPill(nav, pathname);

  return (
    <header data-stagger="down" className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
      <Link
        href="/"
        className="flex h-14 shrink-0 items-center gap-2.5 rounded-full bg-surface pl-1.5 pr-5"
        aria-label="TeamHub home"
      >
        <Image src="/brand/logo-96.png" alt="" width={44} height={44} priority className="size-11 shrink-0" />
        <span className="text-[17px] font-semibold tracking-tight">TeamHub</span>
      </Link>

      <div className="ml-auto flex items-center gap-2 lg:hidden">
        <ThemeToggle orientation="horizontal" />
      </div>

      <nav
        ref={nav}
        aria-label="Main"
        className="no-scrollbar relative order-last flex h-14 w-full items-center gap-1 overflow-x-auto rounded-full bg-surface p-1.5 lg:order-none lg:mx-auto lg:w-auto"
      >
        <span ref={pill} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 rounded-full bg-inverse" />
        {TOP_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative whitespace-nowrap rounded-full px-5 py-2.5 text-[15px] transition-colors ${
                active ? "bg-inverse font-medium text-inverse-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              {item.label}
              {item.soon && (
                <span className={`ml-1.5 rounded-full px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide ${active ? "bg-inverse-ink/15" : "bg-surface-3 text-ink-2"}`}>
                  Soon
                </span>
              )}
              {item.href === "/collection" && chestCount > 0 && (
                <>
                  <span className="absolute right-2 top-2 size-2 rounded-full bg-lime-strong ring-2 ring-surface" aria-hidden="true" />
                  <span className="sr-only">, {chestCount} {chestCount === 1 ? "chest" : "chests"} to open</span>
                </>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="hidden h-14 items-center gap-1 rounded-full bg-surface p-1.5 sm:flex">
        <IconButton label="Search">
          <Search className="size-5" strokeWidth={1.75} />
        </IconButton>
        <IconButton label={`Notifications, ${attentionCount} need attention`}>
          <span className="relative">
            <Bell className="size-5" strokeWidth={1.75} />
            {attentionCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-surface bg-danger" />
            )}
          </span>
        </IconButton>
        <IconButton label="Help">
          <CircleHelp className="size-5" strokeWidth={1.75} />
        </IconButton>
      </div>

      <AccountMenu user={user} />
    </header>
  );
}

function IconButton({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="grid size-11 place-items-center rounded-full text-ink hover:bg-surface-2"
    >
      {children}
    </button>
  );
}
