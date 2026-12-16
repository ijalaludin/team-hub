import Link from "next/link";
import { COLLECTION_ENABLED } from "@/lib/features";
import { Gift, GitBranch, GitCommitHorizontal, Mail, MessageSquareText, ShieldCheck, UserX } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { StatusLabel } from "@/components/ui/StatusLabel";
import type { Role } from "@/lib/types";
import { getSessionUser } from "@/server/auth/session";
import { getTeamOverview, type Member, type MemberTask } from "@/server/services/team";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<Role, string> = { TEAM_LEAD: "Team Lead", DEVELOPER: "Developer" };

const PLAN_NEEDS: Record<NonNullable<MemberTask["planNeeds"]>, string> = {
  write: "Plan not written",
  finish: "Plan in draft",
  revise: "Plan needs changes",
};

// BLUEPRINT §3
const PERMISSIONS: [string, string][] = [
  ["Manage users, invite people, set roles", "No"],
  ["Create and edit projects", "No"],
  ["Propose a task or enhancement", "Yes, lands in Backlog unassigned"],
  ["Assign tasks, set priority", "No"],
  ["Write and edit a task's plan", "Own tasks only"],
  ["Approve a plan", "No"],
  ["Change status, post progress", "Own tasks only"],
  ["Create personal API tokens", "Own tokens only"],
];

export default async function TeamPage() {
  const me = await getSessionUser();
  const { members, inactive, totals, stickerTotal } = getTeamOverview();

  const tiles = [
    { label: "Active members", value: totals.active, note: `${totals.leads} lead · ${totals.developers} developers` },
    { label: "Open tasks assigned", value: totals.openAssigned, note: totals.active ? `about ${Math.round((totals.openAssigned / totals.active) * 10) / 10} each` : "" },
    { label: "Unassigned", value: totals.unassigned, note: totals.unassigned ? "waiting in the backlog" : "nothing waiting" },
    { label: "Deactivated", value: inactive.length, note: "can't sign in" },
  ];

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Team</h1>
        <p className="mt-1 text-[15px] text-ink-2 sm:text-base">Who is on the team, what each person is working on, and who may do what.</p>
      </header>

      <section data-reveal data-stagger aria-label="Team summary" className="grid grid-cols-2 gap-3 rounded-[28px] bg-surface p-3 sm:grid-cols-4">
        {tiles.map((s, i) => (
          <div key={s.label} className={`rounded-[22px] p-4 ${i === 0 ? "featured-forest text-white" : "bg-surface-2"}`}>
            <p className={`text-sm ${i === 0 ? "text-white/85" : "text-ink-2"}`}>{s.label}</p>
            <p className="mt-3 text-[30px] font-semibold leading-none tracking-tight">
              <span data-count={s.value}>{s.value}</span>
            </p>
            <p className={`mt-1.5 text-xs ${i === 0 ? "text-white/75" : "text-muted"}`}>{s.note}</p>
          </div>
        ))}
      </section>

      <section aria-label="Members" className="grid gap-6 lg:grid-cols-2">
        {members.map((m) => (
          <MemberCard key={m.id} m={m} isMe={m.id === me.id} stickerTotal={stickerTotal} />
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <ShieldCheck className="size-5" strokeWidth={1.75} aria-hidden="true" />
            Roles
          </h2>
          <p className="mt-1 text-sm text-muted">A Team Lead can do everything below. What a developer can do:</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-sm">
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className="pb-2 font-medium">Action</th>
                  <th scope="col" className="pb-2 font-medium">Developer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {PERMISSIONS.map(([action, dev]) => (
                  <tr key={action}>
                    <th scope="row" className="py-2.5 pr-4 font-normal">{action}</th>
                    <td className={`py-2.5 ${dev === "No" ? "text-muted" : ""}`}>{dev}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="flex flex-col gap-6 xl:col-span-4">
          {inactive.length > 0 && (
            <Card>
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
                <UserX className="size-5" strokeWidth={1.75} aria-hidden="true" />
                Deactivated
              </h2>
              <p className="mt-1 text-sm text-muted">They can't sign in and can't be assigned tasks.</p>
              <ul className="mt-3 flex flex-col gap-1">
                {inactive.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-2xl p-2.5">
                    <span className="opacity-60"><Avatar name={m.name} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm">{m.name}</span>
                      <span className="block truncate text-xs text-muted">{ROLE_LABEL[m.role]} · joined {m.joinedLabel}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {me.role === "TEAM_LEAD" && (
            <Card>
              <h2 className="text-xl font-semibold tracking-tight">Managing the team</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">Invite people, change roles, and deactivate accounts.</p>
              <Link href="/admin/users" className="mt-4 inline-flex h-10 items-center rounded-full bg-inverse px-4 text-sm font-medium text-inverse-ink">
                Manage users
              </Link>
            </Card>
          )}
        </div>
      </div>
    </ScrollMotion>
  );
}

function MemberCard({ m, isMe, stickerTotal }: { m: Member; isMe: boolean; stickerTotal: number }) {
  const stats = [
    { label: "Open", value: m.counts.open },
    { label: "Blocked", value: m.counts.blocked, alert: m.counts.blocked > 0 },
    { label: "In review", value: m.counts.inReview },
    { label: "Done", value: m.counts.done },
  ];

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <Avatar name={m.name} size="md" />
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold leading-tight tracking-tight">
            {m.name}
            {isMe && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-2">You</span>}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${m.role === "TEAM_LEAD" ? "bg-lime text-[#1a3a05]" : "bg-surface-3 text-ink-2"}`}>
              {ROLE_LABEL[m.role]}
            </span>
            <a href={`mailto:${m.email}`} className="inline-flex min-w-0 items-center gap-1.5 hover:text-ink hover:underline">
              <Mail className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{m.email}</span>
            </a>
          </p>
          {m.owns.length > 0 && (
            <p className="mt-1.5 text-xs text-ink-2">
              Owns{" "}
              {m.owns.map((k, i) => (
                <span key={k}>
                  {i > 0 && ", "}
                  <Link href={`/projects/${k}`} className="font-semibold hover:underline">{k}</Link>
                </span>
              ))}
            </p>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-4 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-surface-2 px-3 py-2.5">
            <dt className="text-xs text-muted">{s.label}</dt>
            <dd className={`mt-1 text-xl font-semibold tabular-nums ${s.alert ? "text-danger" : ""}`}>{s.value}</dd>
          </div>
        ))}
      </dl>

      <div>
        <h3 className="text-sm text-muted">Working on</h3>
        {m.tasks.length === 0 ? (
          <p className="mt-1.5 text-sm text-ink-2">
            {m.role === "TEAM_LEAD" ? "No tasks of their own: reviews plans and assigns work." : "Nothing open right now."}
          </p>
        ) : (
          <ul className="mt-1.5 flex flex-col gap-1">
            {m.tasks.map((t) => (
              <li key={t.code}>
                <Link href={`/tasks/${t.code}`} className="flex items-start gap-3 rounded-2xl p-2.5 hover:bg-surface-2">
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="shrink-0 whitespace-nowrap text-sm font-semibold">{t.code}</span>
                      <span className="min-w-0 truncate text-sm">{t.title}</span>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      {t.branch && (
                        <span className="inline-flex min-w-0 items-center gap-1 font-mono">
                          <GitBranch className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span className="truncate">{t.branch}</span>
                        </span>
                      )}
                      {t.planNeeds && <span className="font-sans text-warn">{PLAN_NEEDS[t.planNeeds]}</span>}
                    </span>
                  </span>
                  <StatusLabel status={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {m.helping.length > 0 && (
        <div>
          <h3 className="text-sm text-muted">Helping on</h3>
          <ul className="mt-1.5 flex flex-col gap-1">
            {m.helping.map((t) => (
              <li key={t.code}>
                <Link href={`/tasks/${t.code}`} className="flex items-start gap-3 rounded-2xl p-2.5 hover:bg-surface-2">
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="shrink-0 whitespace-nowrap text-sm font-semibold">{t.code}</span>
                      <span className="min-w-0 truncate text-sm">{t.title}</span>
                    </span>
                    <span className="mt-1 block text-xs text-muted">with {t.assignee ?? "nobody assigned"}</span>
                  </span>
                  <StatusLabel status={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-1.5 border-t border-line pt-4 text-xs text-muted">
        <span className="flex min-w-0 items-center gap-1.5">
          <MessageSquareText className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          {m.lastReport ? (
            <span>
              Last report {m.lastReport.label} on{" "}
              <Link href={`/tasks/${m.lastReport.code}`} className="font-medium text-ink-2 hover:underline">{m.lastReport.code}</Link>
            </span>
          ) : (
            "No progress reports yet"
          )}
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <GitCommitHorizontal className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          {m.lastCommit ? (
            <span className="min-w-0 truncate" title={m.lastCommit.message}>
              Last commit {m.lastCommit.label} · {m.commitsLastWeek} in the last 7 days
            </span>
          ) : (
            "No commits recorded"
          )}
        </span>
        {COLLECTION_ENABLED && (
          <span className="flex min-w-0 items-center gap-1.5">
            <Gift className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {m.stickers > 0 ? `${m.stickers} of ${stickerTotal} stickers collected` : "No stickers collected yet"}
          </span>
        )}
      </div>
    </Card>
  );
}
