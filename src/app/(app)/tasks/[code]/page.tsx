import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, Gift, Circle, FolderGit2, FolderLock, GitBranch, GitCommitHorizontal, GitCompare, Link2, OctagonAlert, Ticket, UsersRound } from "lucide-react";
import { addHelper, changeAssignee, changeRepos, removeHelper } from "./actions";
import { TaskReposForm } from "@/components/tasks/TaskReposForm";
import { splitScope } from "@/lib/repos";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { PlanFiles } from "@/components/plans/PlanFiles";
import { PlanImport } from "@/components/plans/PlanImport";
import { CopyBrief } from "@/components/tasks/CopyBrief";
import { CopyText } from "@/components/tasks/CopyText";
import { PersonPicker, RemoveButton } from "@/components/people/PersonPicker";
import { PostProgressForm } from "@/components/tasks/PostProgressForm";
import { TaskTabs } from "@/components/tasks/TaskTabs";
import { ProgressItem } from "@/components/tasks/ProgressItem";
import { DueLabel, PriorityChip, TypeLabel } from "@/components/tasks/TaskChips";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { PLAN_STATUS_LABEL, type PlanStatus } from "@/lib/types";
import { COLLECTION_ENABLED } from "@/lib/features";
import { getSessionUser } from "@/server/auth/session";
import { buildBrief, buildPlanPrompt } from "@/server/services/brief";
import { getReportContext } from "@/server/services/progress";
import { getTaskPeople, type TaskPeople, MAX_HELPERS } from "@/server/services/tasks";
import { getTaskDetail, type TaskCode, type TaskLink } from "@/server/services/projects";

export const dynamic = "force-dynamic";

const PLAN_TONE: Record<PlanStatus, string> = {
  APPROVED: "bg-ok-soft text-ok",
  SUBMITTED: "bg-warn-soft text-warn",
  CHANGES_REQUESTED: "bg-danger-soft text-danger",
  DRAFT: "bg-surface-3 text-ink-2",
};

export default async function TaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ created?: string; reported?: string; chest?: string; plan?: string }>;
}) {
  const { code } = await params;
  const sp = await searchParams;
  const created = sp.created === "1";
  const user = await getSessionUser();
  const d = getTaskDetail(code);
  const context = getReportContext(user, code);
  const people = getTaskPeople(user, code);
  if (!d || !context || !people) notFound();
  // While the Collection is "coming soon", chests are earned silently: no hint, no banner.
  const report = COLLECTION_ENABLED ? context : { ...context, chestHint: null, chest: null };
  const chest = sp.chest === "1" ? report.chest : null;
  const t = d.card;

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const brief = buildBrief(d, `${proto}://${host}`);
  // The assignee, the project owner or a Team Lead submits the plan, until the task is done.
  const canPlan = report.canPlan && t.status !== "DONE";
  const planImport = canPlan ? <PlanImport code={t.code} prompt={buildPlanPrompt(d)} replacesVersion={d.plan?.version ?? null} /> : null;
  const planPanel = !d.plan ? (
    <FullPanel title="Plan files">
      <p className="mt-2 text-[15px] text-muted">
        No plan yet. {t.assignee ? `${t.assignee} writes one with their AI tool and submits it here.` : "It gets written once the task is assigned."}
      </p>
      {planImport && <div className="mt-6">{planImport}</div>}
    </FullPanel>
  ) : (
    <FullPanel
      title="Plan files"
      meta={d.plan.approvedBy && d.plan.approvedLabel ? `Version ${d.plan.version}, approved by ${d.plan.approvedBy} on ${d.plan.approvedLabel}` : `Version ${d.plan.version}, updated ${d.plan.updatedLabel}`}
    >
      <p className="mt-2 max-w-4xl text-[15px] leading-relaxed text-ink-2">{d.plan.overview}</p>
      <div className="mt-5">
        {d.plan.files.length > 0 ? (
          <PlanFiles files={d.plan.files} tall />
        ) : (
          <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
            This plan was written before plan files existed, so it has only the summary and steps on the Task tab.
          </p>
        )}
      </div>
      {planImport && (
        <details className="group mt-6 border-t border-line pt-4">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" strokeWidth={2} aria-hidden="true" />
            Submit a new version from your AI tool
          </summary>
          <div className="mt-4">{planImport}</div>
        </details>
      )}
    </FullPanel>
  );
  const planBadge = d.plan ? (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${PLAN_TONE[d.plan.status]}`}>
      {PLAN_STATUS_LABEL[d.plan.status]} · v{d.plan.version}
    </span>
  ) : (
    <span className="text-xs font-normal opacity-70">None yet</span>
  );

  return (
    <ScrollMotion className="flex flex-col gap-6">
      {created && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-ok-soft px-4 py-3 text-sm text-ok">
          <CheckCircle2 className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>
            <span className="font-semibold">{t.code} created.</span>{" "}
            <span className="text-ink-2">Preview build: it&apos;s kept in memory until the dev server restarts.</span>
          </span>
        </p>
      )}
      {(sp.reported === "1" || (sp.chest === "1" && !chest)) && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-ok-soft px-4 py-3 text-sm text-ok">
          <CheckCircle2 className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="font-semibold">Progress posted.</span>
        </p>
      )}
      {sp.plan === "1" && d.plan && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-ok-soft px-4 py-3 text-sm text-ok">
          <CheckCircle2 className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>
            <span className="font-semibold">Plan version {d.plan.version} submitted.</span>{" "}
            <span className="text-ink-2">
              {d.plan.files.length} {d.plan.files.length === 1 ? "file" : "files"}, {d.plan.steps.length} {d.plan.steps.length === 1 ? "step" : "steps"}. It waits for the Team Lead&apos;s review.
            </span>
          </span>
        </p>
      )}
      {chest && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-lime px-4 py-3 text-sm text-lime-ink">
          <Gift className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>
            <span className="font-semibold">{t.code} is done.</span>{" "}
            {chest.forViewer ? `You earned a ${chest.label}.` : `${chest.recipient} earned a ${chest.label}.`}
          </span>
          {chest.forViewer && !chest.opened && (
            <Link href="/collection" className="ml-auto flex h-9 items-center gap-1.5 rounded-full bg-inverse px-4 font-semibold text-inverse-ink hover:opacity-90">
              Open it
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          )}
        </p>
      )}
      <header data-reveal className="flex flex-col gap-4">
        <Link href={`/projects/${d.project.key}`} className="flex w-fit items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          {d.project.name} board
        </Link>
        <div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="rounded-md bg-inverse px-2 py-0.5 text-sm font-semibold text-inverse-ink">{t.code}</span>
            <StatusLabel status={t.status} />
            <PriorityChip priority={t.priority} />
            <TypeLabel type={t.type} />
          </p>
          <h1 className="mt-3 max-w-4xl text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">{t.title}</h1>
        </div>
      </header>

      <TaskTabs
        key={sp.plan === "1" ? "plan" : "task"}
        initial={sp.plan === "1" ? "plan" : "task"}
        tabs={[
          { id: "task", label: "Task", content: (
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Main column: what to do, the plan, what happened */}
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-8">
          {d.description && (
            <Card>
              <h2 className="text-xl font-semibold tracking-tight">Description</h2>
              <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{d.description}</p>
            </Card>
          )}

          <Card id="plan-summary">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold tracking-tight">Plan</h2>
              {d.plan && planBadge}
            </div>
            {!d.plan ? (
              <>
                <p className="mt-3 text-[15px] text-muted">
                  No plan yet. {t.assignee ? `${t.assignee} writes one and submits it for review.` : "It gets written once the task is assigned."}
                </p>
                {canPlan && (
                  <a href="#plan" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
                    Submit a plan from your AI tool
                    <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
                  </a>
                )}
              </>
            ) : (
              <>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{d.plan.overview}</p>
                {d.plan.reviewNote && (
                  <p className={`mt-4 rounded-2xl p-3.5 text-sm ${d.plan.status === "CHANGES_REQUESTED" ? "bg-danger-soft" : "bg-surface-2"}`}>
                    <span className="font-semibold">Team Lead note: </span>
                    {d.plan.reviewNote}
                  </p>
                )}
                <div className="mt-5 flex items-center justify-between text-sm text-ink-2">
                  <span>Steps</span>
                  <span className="tabular-nums">
                    {d.plan.steps.filter((s) => s.isDone).length} of {d.plan.steps.length} done
                  </span>
                </div>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full track-striped" aria-hidden="true">
                  <span
                    data-grow
                    className="block h-full rounded-full bg-[var(--forest-1)]"
                    style={{ width: `${d.plan.steps.length ? (d.plan.steps.filter((s) => s.isDone).length / d.plan.steps.length) * 100 : 0}%` }}
                  />
                </span>
                <ol data-stagger className="mt-4 flex flex-col gap-1.5">
                  {d.plan.steps.map((s) => (
                    <li key={s.order} className="flex gap-3 rounded-2xl p-2.5 hover:bg-surface-2">
                      {s.isDone ? (
                        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" strokeWidth={2} aria-label="Done" />
                      ) : (
                        <Circle className="mt-0.5 size-5 shrink-0 text-muted" strokeWidth={1.75} aria-label="Not done" />
                      )}
                      <span className="min-w-0">
                        <span className={`block text-[15px] ${s.isDone ? "text-ink-2 line-through decoration-muted" : ""}`}>
                          {s.order}. {s.title}
                        </span>
                        {s.detail && <span className="block text-xs text-muted">{s.detail}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 text-xs text-muted">
                  {d.plan.approvedBy && d.plan.approvedLabel
                    ? `Approved by ${d.plan.approvedBy} on ${d.plan.approvedLabel}`
                    : `Last updated ${d.plan.updatedLabel}`}
                </p>
                <a href="#plan" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
                  {d.plan.files.length ? `Open the plan files (${d.plan.files.length})` : "Open the Plan tab"}
                  <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
                </a>
              </>
            )}
          </Card>

          {report.canReport && (
            <Card>
              <h2 className="text-xl font-semibold tracking-tight">Post progress</h2>
              <p className="mt-1 text-sm text-ink-2">Move the task along and say what changed. Your AI tool can post the same report through the API.</p>
              <div className="mt-5">
                <PostProgressForm key={`${report.status}-${d.progress.length}`} code={t.code} ctx={report} />
              </div>
            </Card>
          )}

          <Card id="progress" className="scroll-mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold tracking-tight">Progress</h2>
              <span className="text-sm text-ink-2">
                <span data-count={d.percent}>{d.percent}</span>% complete
              </span>
            </div>
            {d.progress.length === 0 ? (
              <p className="mt-3 text-[15px] text-muted">No progress reports yet.</p>
            ) : (
              <ol data-stagger className="mt-5 flex flex-col">
                {d.progress.map((g, i) => (
                  <ProgressItem key={g.id} entry={g} last={i === d.progress.length - 1} />
                ))}
              </ol>
            )}
          </Card>

          <CommitsCard code={d.code} taskCode={t.code} />
        </div>

        {/* Side column: hand-off to an AI tool, facts, boundaries */}
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-4">
          <PeopleCard code={t.code} people={people} meId={user.id} />

          <WhereCard
            code={d.code}
            taskCode={t.code}
            reposForm={
              report.canPlan && t.status !== "DONE" && d.project.repos.length > 1 ? (
                <TaskReposForm key={d.code.repos.map((r) => r.id).join()} action={changeRepos.bind(null, t.code)} repos={d.project.repos} selected={d.code.repos.map((r) => r.id)} />
              ) : null
            }
          />

          <Card>
            <h2 className="text-xl font-semibold tracking-tight">Work on it with AI</h2>
            <div className="mt-4">
              <CopyBrief brief={brief} />
            </div>
          </Card>

          <Card>
            <h2 className="text-xl font-semibold tracking-tight">Details</h2>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
              <dt className="text-muted">Due</dt>
              <dd>
                {d.dueLong ? (
                  <span className="flex flex-wrap items-center gap-2">
                    {d.dueLong}
                    {t.due && t.due.tone !== "later" && <DueLabel due={t.due} />}
                  </span>
                ) : (
                  <span className="text-muted">No due date</span>
                )}
              </dd>
              <dt className="text-muted">Project</dt>
              <dd>
                <Link href={`/projects/${d.project.key}`} className="hover:underline">
                  {d.project.key} · {d.project.name}
                </Link>
              </dd>
              <dt className="text-muted">Proposed by</dt>
              <dd>{d.createdBy}</dd>
              <dt className="text-muted">Created</dt>
              <dd>{d.createdLabel}</dd>
              <dt className="text-muted">Updated</dt>
              <dd>{d.updatedLabel}</dd>
            </dl>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <FolderLock className="size-5" strokeWidth={1.75} aria-hidden="true" />
              Owned paths
            </h2>
            <p className="mt-1 text-sm text-muted">This task may change only these.</p>
            {d.scope.length ? (
              <ul className="mt-3 flex flex-col gap-1.5">
                {d.scope.map((p) => {
                  const { repo, path } = splitScope(p);
                  return (
                    <li key={p} className="flex items-start gap-2 break-all rounded-xl bg-surface-2 px-3 py-2 font-mono text-xs">
                      {repo && <span className="shrink-0 rounded bg-surface-3 px-1 font-semibold">{repo}</span>}
                      {path}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">None recorded yet.</p>
            )}
            {d.otherOwned.length > 0 && (
              <details className="group mt-4">
                <summary className="cursor-pointer text-sm font-medium text-ink-2 hover:text-ink">
                  Owned by other active tasks ({d.otherOwned.length})
                </summary>
                <ul className="mt-2 flex flex-col gap-2.5">
                  {d.otherOwned.map((o) => (
                    <li key={o.code} className="text-xs">
                      <Link href={`/tasks/${o.code}`} className="font-semibold hover:underline">
                        {o.code}
                      </Link>
                      <span className="text-muted"> · {o.assignee ?? "Unassigned"}</span>
                      <span className="mt-1 block break-all font-mono text-ink-2">{o.paths.join(", ")}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <Link2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
              Dependencies
            </h2>
            <DependencyList title="Depends on" empty="Nothing" items={d.dependsOn} warnOpen />
            <DependencyList title="Needed by" empty="No task waits on this" items={d.blocks} />
          </Card>
        </div>
      </div>
          ) },
          { id: "plan", label: "Plan", badge: planBadge, content: planPanel },
        ]}
      />
    </ScrollMotion>
  );
}

function DependencyList({ title, empty, items, warnOpen }: { title: string; empty: string; items: TaskLink[]; warnOpen?: boolean }) {
  return (
    <div className="mt-4">
      <h3 className="text-sm text-muted">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-1.5 text-sm text-ink-2">{empty}</p>
      ) : (
        <ul className="mt-1.5 flex flex-col gap-1">
          {items.map((x) => (
            <li key={x.code}>
              <Link href={`/tasks/${x.code}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{x.code}</span>
                  <span className="block truncate text-xs text-ink-2">{x.title}</span>
                </span>
                <StatusLabel status={x.status} />
              </Link>
              {warnOpen && x.status !== "DONE" && (
                <p className="flex items-center gap-1.5 px-2 text-xs text-warn">
                  <OctagonAlert className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  Not done yet: plan around it
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const EXTERNAL = { target: "_blank", rel: "noopener noreferrer" } as const;

/** Repositories, working branch and the monday.com ticket. */
function WhereCard({
  code: c,
  taskCode,
  reposForm,
}: {
  code: TaskCode;
  taskCode: string;
  reposForm: React.ReactNode; // shown to people who may change the task's repositories
}) {
  return (
    <Card>
      <h2 className="text-xl font-semibold tracking-tight">Where the work happens</h2>
      <dl className="mt-4 flex flex-col gap-4 text-sm">
        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <GitBranch className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Branch{c.repos.length > 1 && <span className="text-xs">(same name in each repository)</span>}
          </dt>
          <dd className="mt-1.5">
            {c.branch ? (
              <CopyText text={c.branch} label="branch name" />
            ) : (
              <span className="block rounded-xl bg-surface-2 px-3 py-2 text-ink-2">
                Not set yet. It gets named when the task is planned, e.g. <code className="font-mono text-xs">feature/{taskCode}-…</code>
              </span>
            )}
          </dd>
        </div>

        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <FolderGit2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
            {c.repos.length === 1 ? "Repository" : `Repositories (${c.repos.length})`}
          </dt>
          <dd className="mt-1.5 flex flex-col gap-2">
            {c.repos.map((r) => (
              <div key={r.id} className="rounded-2xl bg-surface-2 p-3">
                <p className="flex min-w-0 items-center gap-2">
                  <span className="rounded-md bg-inverse px-1.5 py-0.5 font-mono text-xs font-semibold text-inverse-ink">{r.name}</span>
                  <a href={r.url} {...EXTERNAL} className="inline-flex min-w-0 items-center gap-1 break-all font-medium hover:underline">
                    {r.label}
                    <ArrowUpRight className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  </a>
                </p>
                <p className="mt-1 text-xs text-muted">
                  Base branch {r.defaultBranch}
                  {r.commits > 0 && ` · ${r.commits} ${r.commits === 1 ? "commit" : "commits"}`}
                </p>
                {c.branch && (
                  <div className="mt-2 flex flex-col gap-1.5">
                    <CopyText text={r.commits ? `git switch ${c.branch}` : `git switch -c ${c.branch} origin/${r.defaultBranch}`} label={`git command for ${r.name}`} />
                    {r.commits > 0 ? (
                      <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                        <a href={r.branchUrl!} {...EXTERNAL} className="inline-flex items-center gap-1 text-ink-2 hover:text-ink hover:underline">
                          Open branch
                          <ArrowUpRight className="size-3" strokeWidth={2} aria-hidden="true" />
                        </a>
                        <a href={r.compareUrl!} {...EXTERNAL} className="inline-flex items-center gap-1 text-ink-2 hover:text-ink hover:underline">
                          <GitCompare className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Changes vs {r.defaultBranch}
                        </a>
                      </span>
                    ) : (
                      <span className="text-xs text-muted">Not pushed yet: create it with the command above.</span>
                    )}
                  </div>
                )}
              </div>
            ))}
            {reposForm}
          </dd>
        </div>

        <div>
          <dt className="flex items-center gap-1.5 text-muted">
            <Ticket className="size-4" strokeWidth={1.75} aria-hidden="true" />
            monday.com ticket
          </dt>
          <dd className="mt-1">
            {c.ticket && <span className="mr-2 rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-xs font-semibold">{c.ticket}</span>}
            {c.monday ? (
              <a href={c.monday.url} {...EXTERNAL} className="inline-flex items-center gap-1 font-medium hover:underline">
                Item #{c.monday.itemId}
                <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
              </a>
            ) : (
              <span className="text-muted">Not linked</span>
            )}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

/** Commits recorded for the task, newest first. */
function CommitsCard({ code: c, taskCode }: { code: TaskCode; taskCode: string }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <GitCommitHorizontal className="size-5" strokeWidth={1.75} aria-hidden="true" />
          Commits
          <span className="text-base font-normal text-muted">{c.commits.length}</span>
        </h2>
        {c.commits.length > 0 && (
          <span className="text-sm tabular-nums">
            <span className="text-ok">+{c.totals.additions}</span> <span className="text-danger">−{c.totals.deletions}</span>
            <span className="text-muted"> lines</span>
          </span>
        )}
      </div>
      {c.branch && <p className="mt-1 text-sm text-muted">On <code className="font-mono text-xs text-ink-2">{c.branch}</code></p>}
      {c.commits.length === 0 ? (
        <p className="mt-3 text-[15px] text-muted">
          No commits yet. Mention <code className="font-mono text-sm text-ink-2">{c.ticket ?? taskCode}</code> in each commit message so it shows up here.
        </p>
      ) : (
        <ol data-stagger className="mt-4 flex flex-col divide-y divide-line">
          {c.commits.map((x) => (
            <li key={x.sha} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <a
                href={x.url}
                {...EXTERNAL}
                title={x.sha}
                aria-label={`Commit ${x.shortSha} on the repository`}
                className="mt-0.5 shrink-0 rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-xs hover:bg-surface-3"
              >
                {x.shortSha}
              </a>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-[15px]">{x.message}</span>
                <span className="mt-0.5 block text-xs text-muted">
                  {c.repos.length > 1 && <span className="mr-1.5 rounded bg-surface-2 px-1 font-mono font-semibold text-ink-2">{x.repo}</span>}
                  {x.author} · {x.when}
                </span>
              </span>
              <span className="shrink-0 text-right text-xs tabular-nums">
                <span className="text-ok">+{x.additions}</span> <span className="text-danger">−{x.deletions}</span>
                <span className="block text-muted">
                  {x.filesChanged} {x.filesChanged === 1 ? "file" : "files"}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/** A full-width tab panel (Plan). Not a <Card>: scroll reveals inside a hidden tab would stay hidden. */
function FullPanel({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[28px] bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {meta && <p className="text-xs text-muted">{meta}</p>}
      </div>
      {children}
    </section>
  );
}

/** Who works on the task: the project owner, the assignee and helpers, with controls for whoever may change them. */
function PeopleCard({ code, people: p, meId }: { code: string; people: TaskPeople; meId: string }) {
  const helperChoices = p.candidates.filter((c) => c.id !== p.assignee?.id && !p.helpers.some((h) => h.id === c.id));
  const Person = ({ name, you }: { name: string; you: boolean }) => (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar name={name} />
      <span className="truncate">{name}</span>
      {you && <span className="rounded-full bg-lime px-2 py-0.5 text-xs font-semibold text-lime-ink">You</span>}
    </span>
  );
  return (
    <Card>
      <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
        <UsersRound className="size-5" strokeWidth={1.75} aria-hidden="true" />
        People
      </h2>

      <div className="mt-4 flex flex-col gap-4 text-sm">
        <div>
          <p className="text-muted">Assignee</p>
          {p.canAssign ? (
            <div className="mt-1.5">
              <PersonPicker
                key={p.assignee?.id ?? "none"}
                action={changeAssignee.bind(null, code)}
                label={p.assignee ? `Responsible for the task. Change to hand it over.` : "Pick who is responsible for the task."}
                options={p.candidates}
                value={p.assignee?.id ?? ""}
                {...(p.canUnassign || !p.assignee ? { noneLabel: "Unassigned" } : { placeholder: "Choose someone" })}
                submitLabel={p.assignee ? "Reassign" : "Assign"}
              />
            </div>
          ) : (
            <p className="mt-1.5">{p.assignee ? <Person name={p.assignee.name} you={p.assignee.id === meId} /> : <span className="text-ink-2">Unassigned</span>}</p>
          )}
        </div>

        <div>
          <p className="flex items-baseline justify-between gap-2 text-muted">
            Helpers
            <span className="text-xs tabular-nums">
              {p.helpers.length} of {MAX_HELPERS}
            </span>
          </p>
          {p.helpers.length ? (
            <ul className="mt-1.5 flex flex-col gap-1">
              {p.helpers.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 py-1.5 pl-2.5 pr-1">
                  <Person name={h.name} you={h.id === meId} />
                  {p.canManageHelpers && <RemoveButton action={removeHelper.bind(null, code, h.id)} label={`Remove ${h.name} as a helper`} />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-ink-2">{p.done ? "Nobody helped on it." : "Nobody yet."}</p>
          )}
          {p.canManageHelpers && p.assignee && p.helpers.length < MAX_HELPERS && helperChoices.length > 0 && (
            <div className="mt-3">
              <PersonPicker
                key={p.helpers.map((h) => h.id).join(",")}
                action={addHelper.bind(null, code)}
                label="Add a helper: they can post progress on this task."
                options={helperChoices}
                placeholder="Choose someone"
                submitLabel="Add"
              />
            </div>
          )}
          {p.canManageHelpers && !p.assignee && <p className="mt-1.5 text-xs text-muted">Assign the task first, then add helpers.</p>}
        </div>

        <div className="border-t border-line pt-3">
          <p className="text-muted">Project owner</p>
          <p className="mt-1.5">{p.owner ? <Person name={p.owner.name} you={p.owner.id === meId} /> : <span className="text-ink-2">Not decided yet</span>}</p>
        </div>
      </div>
    </Card>
  );
}
