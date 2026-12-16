"use client";

// The account button in the top bar: who is signed in, Settings, Sign out.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, KeyRound, LogOut, Settings, UsersRound } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { signOutAction } from "@/server/auth/actions";

export function AccountMenu({ user }: { user: { name: string; email: string; roleLabel: string; isLead: boolean } }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] hover:bg-surface-2";

  return (
    <div ref={root} className="relative hidden sm:block">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label={`Account menu for ${user.name}`}
        className="flex h-14 items-center gap-3 rounded-full bg-surface py-1.5 pl-1.5 pr-4 text-left"
      >
        <Avatar name={user.name} size="md" />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-medium leading-tight">{user.name}</span>
          <span className="block max-w-36 truncate text-xs text-muted">{user.roleLabel}</span>
        </span>
        <ChevronDown className={`size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div id="account-menu" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-[22px] bg-surface p-2 shadow-[0_12px_40px_rgb(0_0_0/0.18)] ring-1 ring-line">
          <p className="px-3 pb-2 pt-1.5 text-xs text-muted">
            Signed in as <span className="block truncate text-sm text-ink">{user.email}</span>
          </p>
          <Link href="/settings" onClick={() => setOpen(false)} className={item}>
            <Settings className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
            Settings
          </Link>
          <Link href="/settings/tokens" onClick={() => setOpen(false)} className={item}>
            <KeyRound className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
            API tokens
          </Link>
          {user.isLead && (
            <Link href="/admin/users" onClick={() => setOpen(false)} className={item}>
              <UsersRound className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
              Manage users
            </Link>
          )}
          <form action={signOutAction} className="mt-1 border-t border-line pt-1">
            <button type="submit" className={item}>
              <LogOut className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
