// Progress views for the Progress page, and posting a report (BLUEPRINT §4 ProgressUpdate, module: progress).
// Reports posted here go to the in-memory store until the database lands; POST /api/v1/tasks/{code}/progress
// will call postProgress() too.
import { addProgress, getProject, getUser, listProgress, listProjects, listTasks, patchTask } from "@/server/data/mock";
import { taskBranch } from "@/lib/branch";
import { CHEST_LABEL, TASK_STATUSES, type ProgressUpdate, type Task, type TaskStatus, type User } from "@/lib/types";
import { awardChestForTask, chestForTask, ODDS } from "@/server/services/rewards";
import { toProgressEntry, type ProgressEntry } from "@/server/services/projects";
import { canPlan, canReport } from "@/server/services/access";

/** An active task with no report for this many days counts as going quiet. */
export const QUIET_DAYS = 3;

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export interface FeedEntry extends ProgressEntry {
  task: { code: string; title: string; status: TaskStatus; projectKey: string };
  day: string; // UTC day, "2026-12-09", for grouping
}

export interface ProgressFeed {
  entries: FeedEntry[]; // newest first
  dayLabels: Record<string, string>; // "2026-12-09" -> "Today" | "Yesterday" | "Wednesday 9 December 2026"
  authors: string[];
  projects: { key: string; name: string }[];
  stats: { total: number; lastWeek: number; viaApi: number; withBlockers: number };
  quiet: { code: string; title: string; assignee: string | null; status: TaskStatus; lastLabel: string }[];
}

// Timestamps are shown in UTC (see toProgressEntry), so days are UTC days too.
const utcDay = (d: Date) => d.toISOString().slice(0, 10);

export function getProgressFeed(now = new Date()): ProgressFeed {
  const tasks = listTasks();
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const updates = [...listProgress()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const entries = updates
    .map<FeedEntry | null>((g) => {
      const t = taskById.get(g.taskId);
      if (!t) return null;
      return {
        ...toProgressEntry(g),
        task: { code: t.code, title: t.title, status: t.status, projectKey: getProject(t.projectId)?.key ?? t.code.split("-")[0] },
        day: g.createdAt.slice(0, 10),
      };
    })
    .filter((e): e is FeedEntry => !!e);

  const today = utcDay(now);
  const yesterday = utcDay(new Date(now.getTime() - 86_400_000));
  const dayLabels: Record<string, string> = {};
  for (const e of entries) {
    dayLabels[e.day] ??= e.day === today ? "Today" : e.day === yesterday ? "Yesterday" : dayFormat.format(new Date(`${e.day}T00:00:00Z`));
  }

  const weekAgo = now.getTime() - 7 * 86_400_000;
  const latestByTask = new Map<string, string>();
  for (const g of updates) if (!latestByTask.has(g.taskId)) latestByTask.set(g.taskId, g.createdAt);

  const quiet = tasks
    .filter((t) => t.status !== "DONE" && t.status !== "BACKLOG")
    .map((t) => ({ t, last: latestByTask.get(t.id) }))
    .filter(({ last }) => !last || now.getTime() - Date.parse(last) > QUIET_DAYS * 86_400_000)
    .map(({ t, last }) => {
      const days = last ? Math.floor((now.getTime() - Date.parse(last)) / 86_400_000) : null;
      return {
        code: t.code,
        title: t.title,
        assignee: getUser(t.assigneeId)?.name ?? null,
        status: t.status,
        lastLabel: days === null ? "No reports yet" : `Last report ${days} days ago`,
      };
    });

  return {
    entries,
    dayLabels,
    authors: [...new Set(entries.map((e) => e.author))].sort(),
    projects: listProjects()
      .filter((p) => entries.some((e) => e.task.projectKey === p.key))
      .map((p) => ({ key: p.key, name: p.name })),
    stats: {
      total: entries.length,
      lastWeek: updates.filter((g) => Date.parse(g.createdAt) >= weekAgo).length,
      viaApi: entries.filter((e) => e.source === "API").length,
      withBlockers: entries.filter((e) => e.blockers).length,
    },
    quiet,
  };
}

// ---- Posting a report (BLUEPRINT §3: Team Lead, or the task's assignee) ----

export type ReportField = "status" | "percent" | "completedWork" | "pendingWork" | "blockers" | "filesModified" | "testResults";
export type ReportValues = Record<ReportField, string>;
export type ReportResult =
  | { ok: true; chestAwarded: boolean }
  | { ok: false; errors: Partial<Record<ReportField | "form", string>>; values: ReportValues };

export const REPORT_LIMIT = 2000;

// Who may post: the assignee, helpers, the project owner or a Team Lead (services/access.ts).
export { canReport };

export function readReportValues(form: FormData): ReportValues {
  const s = (k: string) => String(form.get(k) ?? "").trim();
  return {
    status: s("status"),
    percent: s("percent"),
    completedWork: s("completedWork"),
    pendingWork: s("pendingWork"),
    blockers: s("blockers"),
    filesModified: s("filesModified"),
    testResults: s("testResults"),
  };
}

const NEEDS_BRANCH: TaskStatus[] = ["IN_PROGRESS", "BLOCKED", "IN_REVIEW", "DONE"];

export function postProgress(user: User, code: string, v: ReportValues, now = new Date()): ReportResult {
  const task = listTasks().find((t) => t.code === code.toUpperCase());
  if (!task) return { ok: false, errors: { form: "This task no longer exists." }, values: v };
  if (!canReport(user, task)) {
    return { ok: false, errors: { form: "Only the task's assignee, its helpers, the project owner or a Team Lead can post progress." }, values: v };
  }

  const errors: Partial<Record<ReportField, string>> = {};
  const status = v.status as TaskStatus;
  if (!TASK_STATUSES.includes(status)) errors.status = "Choose the task's status after this report.";
  else if (!task.assigneeId && status !== "BACKLOG") errors.status = "Assign the task before moving it out of the backlog.";

  let percent = Number(v.percent);
  if (status === "DONE") percent = 100;
  else if (v.percent === "" || !Number.isInteger(percent) || percent < 0 || percent > 100) errors.percent = "Use a whole number from 0 to 100.";

  if (v.completedWork.length < 3) errors.completedWork = "Say what got done since the last report.";
  if (status !== "DONE" && v.pendingWork.length < 3) errors.pendingWork = "Say what is still left to do.";
  if (status === "BLOCKED" && v.blockers.length < 3) errors.blockers = "Say what is blocking the task, so someone can help.";
  for (const f of ["completedWork", "pendingWork", "blockers", "filesModified", "testResults"] as const) {
    if (v[f].length > REPORT_LIMIT) errors[f] = `Keep it under ${REPORT_LIMIT} characters.`;
  }
  if (Object.keys(errors).length) return { ok: false, errors, values: v };

  const at = now.toISOString().replace(/\.\d{3}Z$/, "Z");
  const update: ProgressUpdate = {
    id: `prg_${task.id}_${now.getTime().toString(36)}`,
    taskId: task.id,
    authorId: user.id,
    source: "WEB",
    statusAfter: status,
    percent,
    completedWork: v.completedWork,
    pendingWork: v.pendingWork || "Nothing.",
    blockers: v.blockers || null,
    filesModified: v.filesModified || null,
    dbChanges: null,
    apiChanges: null,
    testResults: v.testResults || null,
    createdAt: at,
  };
  addProgress(update);
  // A task's status always equals its latest report's statusAfter; work past PLANNED needs a branch.
  const branch = task.branch ?? (NEEDS_BRANCH.includes(status) ? taskBranch(task) : null);
  patchTask(task.id, { status, updatedAt: at, branch });

  const chest = status === "DONE" ? awardChestForTask({ ...task, status }, now) : null;
  return { ok: true, chestAwarded: !!chest };
}

export interface ReportContext {
  canReport: boolean;
  canPlan: boolean; // submit the plan: assignee, project owner or Team Lead (not helpers)
  status: TaskStatus;
  percent: number; // latest report's, 100 when DONE
  assigned: boolean;
  /** What reaching DONE will award, or null when the task already earned its chest or has no assignee. */
  chestHint: { label: string; recipient: string; cards: number } | null;
  /** The chest this task earned, if any (for the banner after a DONE report). */
  chest: { label: string; recipient: string; forViewer: boolean; opened: boolean } | null;
}

export function getReportContext(user: User, code: string): ReportContext | null {
  const task = listTasks().find((t) => t.code === code.toUpperCase());
  if (!task) return null;
  const latest = listProgress()
    .filter((g) => g.taskId === task.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const earned = chestForTask(task.id);
  const assignee = getUser(task.assigneeId);
  return {
    canReport: canReport(user, task),
    canPlan: canPlan(user, task),
    status: task.status,
    percent: task.status === "DONE" ? 100 : (latest?.percent ?? 0),
    assigned: !!task.assigneeId,
    chestHint:
      earned || !assignee
        ? null
        : { label: CHEST_LABEL[ODDS[task.priority].tier], recipient: assignee.id === user.id ? "you" : assignee.name, cards: ODDS[task.priority].cards },
    chest: earned
      ? {
          label: CHEST_LABEL[earned.tier],
          recipient: getUser(earned.userId)?.name ?? "The assignee",
          forViewer: earned.userId === user.id,
          opened: !!earned.openedAt,
        }
      : null,
  };
}
