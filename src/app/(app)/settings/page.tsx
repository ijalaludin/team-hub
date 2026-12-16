import Link from "next/link";
import { ArrowRight, KeyRound, LockKeyhole, PlugZap } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { MotionStatus, ThemePicker } from "@/components/settings/Appearance";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { getSessionUser } from "@/server/auth/session";
import { getMondayStatus } from "@/server/services/monday";
import { listMyTokens } from "@/server/services/tokens";

export const dynamic = "force-dynamic";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function SettingsPage() {
  const me = await getSessionUser();
  const tokens = listMyTokens(me.id);
  const monday = getMondayStatus();
  const usable = tokens.filter((t) => t.state === "ACTIVE" || t.state === "EXPIRING").length;

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Settings</h1>
        <p className="mt-1 text-[15px] text-ink-2 sm:text-base">Your profile, how TeamHub looks, access for your AI tools, and the monday.com connection.</p>
      </header>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-7">
          <Card>
            <h2 className="text-xl font-semibold tracking-tight">Profile</h2>
            <div className="mt-4 flex items-center gap-4">
              <Avatar name={me.name} size="md" />
              <div className="min-w-0">
                <p className="text-lg font-semibold leading-tight">{me.name}</p>
                <p className="truncate text-sm text-ink-2">{me.email}</p>
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
              <dt className="text-muted">Role</dt>
              <dd>{me.role === "TEAM_LEAD" ? "Team Lead" : "Developer"}</dd>
              <dt className="text-muted">Member since</dt>
              <dd>{dayFormat.format(new Date(me.createdAt))}</dd>
            </dl>
            <p className="mt-5 rounded-2xl bg-surface-2 p-3.5 text-sm text-ink-2">
              {me.role === "TEAM_LEAD"
                ? "Names, emails and roles are managed by Team Leads. Editing arrives with sign-in (Milestone 1)."
                : "Ask a Team Lead to change your name, email or role."}
            </p>
          </Card>

          <Card>
            <h2 className="text-xl font-semibold tracking-tight">Appearance</h2>
            <div className="mt-4 flex flex-col gap-5">
              <ThemePicker />
              <MotionStatus />
            </div>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6 xl:col-span-5">
          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <PlugZap className="size-5" strokeWidth={1.75} aria-hidden="true" />
              monday.com
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">New tasks take their title from the monday.com item you link.</p>
            <p className="mt-4 flex items-center gap-2 text-sm">
              <span className={`size-2.5 rounded-full ${monday.source ? "bg-ok" : "bg-muted"}`} aria-hidden="true" />
              {monday.source ? `Token set (${monday.source === "settings" ? "saved in Settings" : ".env.local"})` : "Not connected"}
            </p>
            <Link
              href="/settings/monday"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-medium text-inverse-ink"
            >
              {me.role !== "TEAM_LEAD" ? "View setup" : monday.source ? "Manage connection" : "Connect monday.com"}
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <KeyRound className="size-5" strokeWidth={1.75} aria-hidden="true" />
              API tokens
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Your AI tool uses a personal token to read its task brief and post progress as you.
            </p>
            <p className="mt-4 text-sm">
              <span className="text-[28px] font-semibold leading-none tracking-tight tabular-nums">{usable}</span>
              <span className="ml-2 text-ink-2">{usable === 1 ? "token in use" : "tokens in use"}</span>
            </p>
            <Link
              href="/settings/tokens"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-medium text-inverse-ink"
            >
              Manage tokens
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <LockKeyhole className="size-5" strokeWidth={1.75} aria-hidden="true" />
              Password
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              You'll change your password here once sign-in exists (Milestone 1). Passwords are stored only as bcrypt hashes.
            </p>
          </Card>
        </div>
      </div>
    </ScrollMotion>
  );
}
