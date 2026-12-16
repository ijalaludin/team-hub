import Link from "next/link";
import { ArrowUpRight, CalendarClock, GitBranch, OctagonAlert, Plus } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { DueLabel } from "@/components/tasks/TaskChips";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { STATUS_DOT } from "@/components/ui/StatusLabel";
import { STATUS_LABEL, TASK_STATUSES } from "@/lib/types";
import { getSessionUser } from "@/server/auth/session";
import { listProjectSummaries, type ProjectSummary } from "@/server/services/projects";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const lead = (await getSessionUser()).role === "TEAM_LEAD";
  const projects = listProjectSummaries();
  const totals = projects.reduce(
    (n, p) => ({ tasks: n.tasks + p.total, active: n.active + p.active, blocked: n.blocked + p.blocked }),
    { tasks: 0, active: 0, blocked: 0 },
  );

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Projects</h1>
          <p className="mt-1 text-[15px] text-ink-2 sm:text-base">
            {projects.length} {projects.length === 1 ? "project" : "projects"} · {totals.tasks} tasks · {totals.active} active
            {totals.blocked > 0 && <> · <span className="text-danger">{totals.blocked} blocked</span></>}
          </p>
        </div>
        {lead && (
          <Link href="/projects/new" className="flex h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-lime-ink hover:bg-lime-strong">
            <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            New project
          </Link>
        )}
      </header>

      {projects.length === 0 ? (
        <Card>
          <p className="text-[15px] text-ink-2">
            {lead ? "No projects yet. Create the first one to start adding tasks." : "No projects yet. A Team Lead creates the first one."}
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {projects.map((p) => (
            <ProjectCard key={p.key} project={p} />
          ))}
        </div>
      )}
    </ScrollMotion>
  );
}

function ProjectCard({ project: p }: { project: ProjectSummary }) {
  return (
    <Card className="flex flex-col gap-6">
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-inverse text-[15px] font-semibold text-inverse-ink">
          {p.key}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold tracking-tight">
            <Link href={`/projects/${p.key}`} className="hover:underline">
              {p.name}
            </Link>
          </h2>
          <p className="mt-1 text-sm text-ink-2">{p.description}</p>
          <p className="mt-1.5 text-xs text-muted">
            Owner: <span className={p.owner ? "font-medium text-ink" : ""}>{p.owner ?? "not decided yet"}</span>
          </p>
        </div>
        <span
          title={p.repos.map((r) => `${r.name}: ${r.label}`).join("\n")}
          className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full bg-surface-2 px-3 text-xs font-medium text-ink-2 sm:flex"
        >
          <GitBranch className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          {p.repos.length === 1 ? p.repos[0].name : `${p.repos.length} repositories`}
          <span className="sr-only">: {p.repos.map((r) => r.name).join(", ")}</span>
        </span>
      </div>

      <div>
        <div className="flex items-end justify-between gap-4">
          <p className="text-[40px] font-semibold leading-none tracking-tight">
            <span data-count={p.percent}>{p.percent}</span>%
          </p>
          <p className="text-sm text-muted">
            {p.done} of {p.total} tasks done
          </p>
        </div>

        {/* Tasks by status, one segment per status in workflow order */}
        <div data-grow className="mt-3 flex h-2.5 gap-[3px] overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          {TASK_STATUSES.filter((s) => p.statusCounts[s] > 0).map((s) => (
            <span key={s} className={`h-full ${STATUS_DOT[s]}`} style={{ flexGrow: p.statusCounts[s] }} />
          ))}
        </div>
        <ul data-stagger className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-2" aria-label="Tasks by status">
          {TASK_STATUSES.map((s) => (
            <li key={s} className={`flex items-center gap-1.5 ${p.statusCounts[s] ? "" : "text-muted"}`}>
              <span className={`size-2 rounded-full ${STATUS_DOT[s]}`} aria-hidden="true" />
              {STATUS_LABEL[s]}
              <span className="font-semibold text-ink">{p.statusCounts[s]}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[20px] bg-surface-2 p-3.5">
          <p className="flex items-center gap-1.5 text-xs text-ink-2">
            <CalendarClock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Next due
          </p>
          {p.nextDue ? (
            <Link href={`/tasks/${p.nextDue.code}`} className="mt-1.5 block hover:underline">
              <span className="block truncate text-sm font-medium">
                {p.nextDue.code} · {p.nextDue.title}
              </span>
              <DueLabel due={p.nextDue.due} />
            </Link>
          ) : (
            <p className="mt-1.5 text-sm text-muted">No open task has a due date</p>
          )}
        </div>
        <div className="rounded-[20px] bg-surface-2 p-3.5">
          <p className="flex items-center gap-1.5 text-xs text-ink-2">
            <OctagonAlert className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Right now
          </p>
          <p className="mt-1.5 text-sm">
            <span className="font-medium">{p.active} active</span>
            <span className="text-muted"> · {p.backlog} in backlog</span>
          </p>
          <p className={`text-xs ${p.blocked ? "font-medium text-danger" : "text-muted"}`}>
            {p.blocked ? `${p.blocked} blocked` : "Nothing blocked"}
          </p>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex -space-x-1.5" aria-hidden="true">
            {p.members.map((m) => (
              <span key={m} className="rounded-full ring-2 ring-surface" title={m}>
                <Avatar name={m} />
              </span>
            ))}
          </span>
          <span className="text-xs text-muted">
            {p.members.length ? `${p.members.length} ${p.members.length === 1 ? "person" : "people"}` : "No one assigned"}
          </span>
          <span className="sr-only">: {p.members.join(", ")}</span>
        </div>
        <Link
          href={`/projects/${p.key}`}
          className="flex h-11 items-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-medium text-inverse-ink"
        >
          Open board
          <ArrowUpRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
