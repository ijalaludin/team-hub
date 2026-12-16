import Link from "next/link";
import { ArrowLeft, KeyRound, ShieldAlert } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { CopyText } from "@/components/tasks/CopyText";
import { Card } from "@/components/ui/Card";
import { getSessionUser } from "@/server/auth/session";
import { EXPIRY_WARNING_DAYS, listMyTokens, type TokenState } from "@/server/services/tokens";

export const dynamic = "force-dynamic";

const STATE: Record<TokenState, { label: string; tone: string }> = {
  ACTIVE: { label: "Active", tone: "bg-ok-soft text-ok" },
  EXPIRING: { label: "Expires soon", tone: "bg-warn-soft text-warn" },
  EXPIRED: { label: "Expired", tone: "bg-surface-3 text-ink-2" },
  REVOKED: { label: "Revoked", tone: "bg-surface-3 text-ink-2" },
};

export default async function TokensPage() {
  const me = await getSessionUser();
  const tokens = listMyTokens(me.id);
  const example = `${tokens.find((t) => t.state === "ACTIVE" || t.state === "EXPIRING")?.prefix ?? "th_yourtoken"}_…`;

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal className="flex flex-col gap-4">
        <Link href="/settings" className="flex w-fit items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Settings
        </Link>
        <div>
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">API tokens</h1>
          <p className="mt-1 max-w-3xl text-[15px] text-ink-2 sm:text-base">
            A personal token lets your AI tool read task briefs and post progress as you. It can do what you can do, on your own tasks.
          </p>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight">Your tokens</h2>
            <span className="text-sm text-muted">{tokens.length} total</span>
          </div>
          {tokens.length === 0 ? (
            <div className="mt-4 rounded-[20px] bg-surface-2 px-5 py-10 text-center">
              <KeyRound className="mx-auto size-6 text-muted" strokeWidth={1.75} aria-hidden="true" />
              <p className="mt-2 text-[15px] font-medium">No tokens yet</p>
              <p className="mt-1 text-sm text-ink-2">Create one for each AI tool or machine you use.</p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="text-xs text-muted">
                    <th scope="col" className="pb-2 font-medium">Name</th>
                    <th scope="col" className="pb-2 font-medium">Status</th>
                    <th scope="col" className="pb-2 font-medium">Created</th>
                    <th scope="col" className="pb-2 font-medium">Last used</th>
                    <th scope="col" className="pb-2 font-medium">Expires</th>
                  </tr>
                </thead>
                <tbody data-stagger className="divide-y divide-line">
                  {tokens.map((t) => {
                    const ended = t.state === "REVOKED" || t.state === "EXPIRED";
                    return (
                      <tr key={t.id} className={ended ? "text-ink-2" : ""}>
                        <td className="py-3 pr-4">
                          <span className="block font-medium">{t.name}</span>
                          <code className="font-mono text-xs text-muted">{t.prefix}_…</code>
                        </td>
                        <td className="py-3 pr-4">
                          <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATE[t.state].tone}`}>
                            {STATE[t.state].label}
                          </span>
                          {t.endedLabel && <span className="mt-1 block text-xs text-muted">on {t.endedLabel}</span>}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4">{t.createdLabel}</td>
                        <td className="whitespace-nowrap py-3 pr-4">{t.lastUsedLabel}</td>
                        <td className="whitespace-nowrap py-3">{ended ? "—" : t.expiresLabel}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-5 rounded-2xl bg-surface-2 p-3.5 text-sm text-ink-2">
            Creating and revoking tokens arrive with the database (Milestone 5). A new token is shown once, when you create it;
            after that TeamHub keeps only a hash and the prefix above. Tokens expiring within {EXPIRY_WARNING_DAYS} days are flagged.
          </p>
        </Card>

        <div className="flex min-w-0 flex-col gap-6 xl:col-span-4">
          <Card>
            <h2 className="text-xl font-semibold tracking-tight">Use it in your AI tool</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Set it as <code className="font-mono text-xs">TEAMHUB_TOKEN</code> in the terminal your tool runs in. The brief from{" "}
              <span className="font-medium text-ink">Copy for AI</span> reads it from there, so the token never goes into a prompt.
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <div>
                <p className="mb-1.5 text-xs text-muted">PowerShell</p>
                <CopyText text={`$env:TEAMHUB_TOKEN = "${example}"`} label="PowerShell command" />
              </div>
              <div>
                <p className="mb-1.5 text-xs text-muted">macOS / Linux</p>
                <CopyText text={`export TEAMHUB_TOKEN="${example}"`} label="shell command" />
              </div>
            </div>
            <p className="mt-3 text-xs text-muted">Replace the value with your full token.</p>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <ShieldAlert className="size-5" strokeWidth={1.75} aria-hidden="true" />
              Keep it safe
            </h2>
            <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-sm text-ink-2">
              <li>One token per tool or machine, so you can revoke just one.</li>
              <li>Never commit it or paste it into a chat or a task.</li>
              <li>Revoke it straight away if it leaks or a laptop is lost.</li>
            </ul>
          </Card>
        </div>
      </div>
    </ScrollMotion>
  );
}
