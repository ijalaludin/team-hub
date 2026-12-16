import Link from "next/link";
import { ArrowLeft, CheckCircle2, CircleDashed, ShieldCheck } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { MondayConnect } from "@/components/settings/MondayConnect";
import { TicketPrefixForm } from "@/components/settings/TicketPrefixForm";
import { Card } from "@/components/ui/Card";
import { getSessionUser } from "@/server/auth/session";
import { getMondayStatus } from "@/server/services/monday";

export const dynamic = "force-dynamic";

const whenFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });

const STEPS = [
  {
    title: "Pick the account",
    body: "The token sees exactly what its monday.com account sees. Use an account that is a member of every board your tasks come from. A dedicated \"TeamHub\" user keeps it independent of any one person.",
  },
  {
    title: "Open the Developer Center",
    body: "In monday.com, click your profile picture in the top-right corner and choose Developers. It opens in a new tab.",
  },
  {
    title: "Copy your token",
    body: "Open My access tokens, click Show, then copy it. Admins can also find it under Administration > Connections > Personal API token.",
  },
  {
    title: "Paste it here and test",
    body: "Paste it below and press Save and test. Add a link to one item to check the token can read that board. It's saved only if monday.com accepts it.",
  },
];

export default async function MondaySettingsPage() {
  const me = await getSessionUser();
  const lead = me.role === "TEAM_LEAD";
  const s = getMondayStatus();

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal className="flex flex-col gap-4">
        <Link href="/settings" className="flex w-fit items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Settings
        </Link>
        <div>
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">monday.com</h1>
          <p className="mt-1 max-w-3xl text-[15px] text-ink-2 sm:text-base">
            New tasks start from a monday.com item link. With a connection, TeamHub reads the item&apos;s name and uses it as the task title.
          </p>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-7">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold tracking-tight">Connection</h2>
              {s.source ? (
                <span className="flex items-center gap-1.5 rounded-full bg-ok-soft px-3 py-1 text-sm font-medium text-ok">
                  <CheckCircle2 className="size-4" strokeWidth={2} aria-hidden="true" />
                  Token set
                </span>
              ) : (
                <span className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-sm font-medium text-ink-2">
                  <CircleDashed className="size-4" strokeWidth={2} aria-hidden="true" />
                  Not connected
                </span>
              )}
            </div>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
              <dt className="text-muted">Token</dt>
              <dd className="font-mono">{s.hint ?? <span className="font-sans text-ink-2">None</span>}</dd>
              <dt className="text-muted">From</dt>
              <dd>
                {s.source === "settings"
                  ? `Saved here by ${s.savedBy}, ${whenFormat.format(new Date(s.savedAt!))} UTC`
                  : s.source === "env"
                    ? "MONDAY_API_TOKEN in .env.local"
                    : <span className="text-ink-2">Not set: titles are typed by hand</span>}
              </dd>
            </dl>
            {s.source === "settings" && (
              <p className="mt-4 rounded-2xl bg-warn-soft p-3.5 text-sm text-warn">
                Preview build: a token saved here lasts until the server restarts (there&apos;s no database yet).
                {s.envAlsoSet ? " After that, the one in .env.local is used." : " For a lasting setup, also put it in .env.local (see below)."}
              </p>
            )}
            <p className="mt-4 text-sm text-ink-2">&quot;Token set&quot; means a token is stored. Test connection checks that monday.com still accepts it.</p>

            <div className="mt-5 border-t border-line pt-5">
              {lead ? (
                <MondayConnect status={s} />
              ) : (
                <p className="text-sm text-ink-2">Only a Team Lead can connect monday.com or change the token. Ask one if task titles aren&apos;t filling in.</p>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-semibold tracking-tight">Ticket numbers and branches</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Every task starts from a monday.com item and takes its ticket number. The branch is <code className="font-mono text-xs text-ink">feature/{s.ticketPrefix}-123456</code>, the same name in every repository the task changes.
            </p>
            <ol className="mt-3 flex list-decimal flex-col gap-1 pl-5 text-sm text-ink-2">
              <li>A column whose text already reads {s.ticketPrefix}-123456 is used as it is.</li>
              <li>Otherwise an Item ID or auto-number column, with the prefix in front.</li>
              <li>Otherwise the item&apos;s own ID, with the prefix in front.</li>
            </ol>
            <p className="mt-2 text-sm text-ink-2">The ticket number stays editable on the new task form, and is required. Without a monday.com connection, type it there.</p>
            <div className="mt-4">
              {lead ? <TicketPrefixForm prefix={s.ticketPrefix} /> : <p className="text-sm">Prefix: <span className="font-mono font-semibold">{s.ticketPrefix}</span></p>}
            </div>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6 xl:col-span-5">
          <Card>
            <h2 className="text-xl font-semibold tracking-tight">How to connect</h2>
            <ol className="mt-4 flex flex-col gap-4">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-inverse text-xs font-semibold text-inverse-ink">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium">{step.title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-ink-2">{step.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <ShieldCheck className="size-5" strokeWidth={1.75} aria-hidden="true" />
              Keeping the token safe
            </h2>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-ink-2">
              <li>TeamHub only reads item and board names, but the token can do anything its account can. Treat it like a password.</li>
              <li>It stays on the server. This page shows only its last four characters, and it&apos;s never in the AI brief.</li>
              <li>
                For a setup that survives restarts, add <code className="font-mono text-xs">MONDAY_API_TOKEN=…</code> to <code className="font-mono text-xs">.env.local</code>{" "}
                (never committed) and restart the server.
              </li>
              <li>If the token leaks, regenerate it in monday.com&apos;s Developer Center. The old one stops working at once.</li>
            </ul>
          </Card>
        </div>
      </div>
    </ScrollMotion>
  );
}
