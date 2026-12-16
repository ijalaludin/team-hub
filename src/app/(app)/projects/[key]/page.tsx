import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Crown, FolderGit2, GitBranch, Plus } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { PersonPicker, RemoveButton } from "@/components/people/PersonPicker";
import { AddRepoForm } from "@/components/projects/AddRepoForm";
import { Avatar } from "@/components/ui/Avatar";
import { parseTaskParams } from "@/components/tasks/filters";
import { TaskBrowser } from "@/components/tasks/TaskBrowser";
import { getSessionUser } from "@/server/auth/session";
import { getProjectBoard, listMemberChoices } from "@/server/services/projects";
import { canManageProject } from "@/server/services/access";
import { addRepo, changeOwner, removeRepo } from "./actions";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { key } = await params;
  const { view: initialView, filters: initialFilters } = parseTaskParams(await searchParams, "board");
  const user = await getSessionUser();
  const board = getProjectBoard(key);
  if (!board) notFound();
  const lead = user.role === "TEAM_LEAD";
  const { project: p, tasks, assignees } = board;
  const manage = canManageProject(user, { ownerId: p.ownerId });

  const stats = [
    { label: "Done", value: p.done, note: `of ${p.total} tasks` },
    { label: "Active", value: p.active, note: "planned to in review" },
    { label: "Blocked", value: p.blocked, note: p.blocked ? "needs unblocking" : "nothing blocked", alert: p.blocked > 0 },
    { label: "Backlog", value: p.backlog, note: "not yet planned" },
  ];

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal className="flex flex-col gap-4">
        <Link href="/projects" className="flex w-fit items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          All projects
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-inverse text-[15px] font-semibold text-inverse-ink">
              {p.key}
            </span>
            <div className="min-w-0">
              <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">{p.name}</h1>
              <p className="mt-1 max-w-2xl text-[15px] text-ink-2">{p.description}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Crown className="size-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-muted">Owner</span>
                {p.owner ? (
                  <span className="flex items-center gap-1.5 font-medium">
                    <Avatar name={p.owner} />
                    {p.owner}
                    {p.ownerId === user.id && <span className="rounded-full bg-lime px-2 py-0.5 text-xs font-semibold text-lime-ink">You</span>}
                  </span>
                ) : (
                  <span className="text-ink-2">Not decided yet</span>
                )}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link
              href={`/projects/${p.key}/new`}
              className="flex h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-lime-ink hover:bg-lime-strong"
            >
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              Propose task
            </Link>
          </div>
        </div>
      </header>

      {lead && (
        <section data-reveal aria-label="Project owner" className="flex flex-wrap items-end gap-x-6 gap-y-2 rounded-[28px] bg-surface p-5">
          <div className="w-full max-w-sm">
            <PersonPicker
              action={changeOwner.bind(null, p.key)}
              label="Project owner"
              options={listMemberChoices()}
              value={p.ownerId ?? ""}
              noneLabel="Not decided yet"
              key={p.ownerId ?? "none"}
            />
          </div>
          <p className="max-w-md pb-6 text-sm text-ink-2">
            The owner assigns this project&apos;s tasks, sets their priority and due dates, and adds helpers. Team Leads can always do this too.
          </p>
        </section>
      )}

      <section data-reveal aria-labelledby="repos-title" className="rounded-[28px] bg-surface p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="repos-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <FolderGit2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
            Repositories
            <span className="text-base font-normal text-muted">{p.repos.length}</span>
          </h2>
          <p className="text-sm text-muted">A task can change one or several. Its branch has the same name in each.</p>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {p.repos.map((r) => (
            <li key={r.id} className="flex items-start gap-3 rounded-2xl bg-surface-2 p-3">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="rounded-md bg-inverse px-1.5 py-0.5 font-mono text-xs font-semibold text-inverse-ink">{r.name}</span>
                  <span className="text-xs text-muted">
                    {r.tasks} {r.tasks === 1 ? "task" : "tasks"}
                  </span>
                </span>
                <a href={r.url} target="_blank" rel="noreferrer" className="mt-1.5 flex items-center gap-1 break-all text-sm font-medium hover:underline">
                  {r.label}
                  <ArrowUpRight className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
                <span className="mt-0.5 flex items-center gap-1 font-mono text-xs text-muted">
                  <GitBranch className="size-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {r.defaultBranch}
                </span>
              </span>
              {manage && p.repos.length > 1 && <RemoveButton action={removeRepo.bind(null, p.key, r.id)} label={`Remove the ${r.name} repository`} />}
            </li>
          ))}
        </ul>
        {manage && (
          <div className="mt-3">
            <AddRepoForm action={addRepo.bind(null, p.key)} />
          </div>
        )}
      </section>

      <section data-reveal data-stagger aria-label="Project summary" className="grid grid-cols-2 gap-3 rounded-[28px] bg-surface p-3 sm:grid-cols-4">
        {stats.map((s, i) => (
          <div key={s.label} className={`rounded-[22px] p-4 ${i === 0 ? "featured-forest text-white" : "bg-surface-2"}`}>
            <p className={`text-sm ${i === 0 ? "text-white/85" : "text-ink-2"}`}>{s.label}</p>
            <p className={`mt-3 text-[30px] font-semibold leading-none tracking-tight ${s.alert ? "text-danger" : ""}`}>
              <span data-count={s.value}>{s.value}</span>
            </p>
            <p className={`mt-1.5 text-xs ${i === 0 ? "text-white/75" : "text-muted"}`}>{s.note}</p>
          </div>
        ))}
      </section>

      <TaskBrowser tasks={tasks} assignees={assignees} defaultView="board" initialView={initialView} initialFilters={initialFilters} />
    </ScrollMotion>
  );
}
