// Plan views for the Plans page (BLUEPRINT §3 and §7, module: plans), and importing a plan from the
// developer's AI tool. Approving and requesting changes are not built yet.
import { randomUUID } from "node:crypto";
import { getPlanForTask, getProject, getUser, listPlans, listTasks, savePlan } from "@/server/data/mock";
import { parsePlanBundle } from "@/lib/planFormat";
import { PLAN_STATUSES, type PlanStatus, type TaskStatus, type User } from "@/lib/types";
import { canPlan } from "@/server/services/access";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Review order: what needs the Team Lead first, then what needs the developer, then settled plans. */
export const PLAN_ORDER: PlanStatus[] = ["SUBMITTED", "CHANGES_REQUESTED", "DRAFT", "APPROVED"];

export interface PlanSummary {
  taskCode: string;
  taskTitle: string;
  taskStatus: TaskStatus;
  projectKey: string;
  assignee: string | null;
  status: PlanStatus;
  version: number;
  overview: string;
  reviewNote: string | null;
  stepsDone: number;
  stepsTotal: number;
  nextStep: string | null; // first step not done
  approvedBy: string | null;
  approvedLabel: string | null;
  updatedLabel: string;
  daysSinceUpdate: number;
}

export interface PlansOverview {
  plans: PlanSummary[]; // in PLAN_ORDER, then longest waiting first
  counts: Record<PlanStatus, number>;
  unplanned: { code: string; title: string; assignee: string }[]; // assigned, not done, no plan yet
}

export function getPlansOverview(now = new Date()): PlansOverview {
  const tasks = listTasks();
  const taskById = new Map(tasks.map((t) => [t.id, t]));

  const plans = listPlans()
    .map<PlanSummary | null>((p) => {
      const t = taskById.get(p.taskId);
      if (!t) return null;
      const steps = [...p.steps].sort((a, b) => a.order - b.order);
      return {
        taskCode: t.code,
        taskTitle: t.title,
        taskStatus: t.status,
        projectKey: getProject(t.projectId)?.key ?? t.code.split("-")[0],
        assignee: getUser(t.assigneeId)?.name ?? null,
        status: p.status,
        version: p.version,
        overview: p.overview,
        reviewNote: p.reviewNote,
        stepsDone: steps.filter((s) => s.isDone).length,
        stepsTotal: steps.length,
        nextStep: steps.find((s) => !s.isDone)?.title ?? null,
        approvedBy: getUser(p.approvedById)?.name ?? null,
        approvedLabel: p.approvedAt ? dayFormat.format(new Date(p.approvedAt)) : null,
        updatedLabel: dayFormat.format(new Date(p.updatedAt)),
        daysSinceUpdate: Math.max(0, Math.floor((now.getTime() - Date.parse(p.updatedAt)) / 86_400_000)),
      };
    })
    .filter((p): p is PlanSummary => !!p)
    .sort((a, b) => PLAN_ORDER.indexOf(a.status) - PLAN_ORDER.indexOf(b.status) || b.daysSinceUpdate - a.daysSinceUpdate);

  const counts = Object.fromEntries(PLAN_STATUSES.map((s) => [s, 0])) as Record<PlanStatus, number>;
  for (const p of plans) counts[p.status]++;

  const planned = new Set(listPlans().map((p) => p.taskId));
  const unplanned = tasks
    .filter((t) => t.assigneeId && t.status !== "DONE" && !planned.has(t.id))
    .map((t) => ({ code: t.code, title: t.title, assignee: getUser(t.assigneeId)?.name ?? "Unassigned" }));

  return { plans, counts, unplanned };
}

export interface PlanImportResult {
  ok: boolean;
  errors: string[];
  text: string; // what was pasted, kept so a failed import can be fixed in place
}

/**
 * Saves a pasted plan bundle (see src/lib/planFormat.ts) as the task's plan: a new version, sent for review.
 * Only the assignee or a Team Lead, and not once the task is done.
 */
export function importPlan(user: User, code: string, text: string): PlanImportResult {
  const fail = (...errors: string[]): PlanImportResult => ({ ok: false, errors, text });
  const task = listTasks().find((t) => t.code === code.toUpperCase());
  if (!task) return fail("This task no longer exists.");
  if (!canPlan(user, task)) return fail("Only the task's assignee, the project owner or a Team Lead can submit its plan.");
  if (task.status === "DONE") return fail("The task is done, so its plan can no longer change.");
  if (!text.trim()) return fail("Paste the answer from your AI tool first.");

  const parsed = parsePlanBundle(text);
  if (!parsed.ok) return fail(...parsed.errors);

  const previous = getPlanForTask(task.id);
  const id = previous?.id ?? `pln_${randomUUID().slice(0, 8)}`;
  savePlan({
    id,
    taskId: task.id,
    overview: parsed.overview,
    status: "SUBMITTED",
    reviewNote: null,
    approvedById: null,
    approvedAt: null,
    version: (previous?.version ?? 0) + 1,
    updatedAt: new Date().toISOString(),
    steps: parsed.steps.map((s) => ({ ...s, id: `${id}_s${s.order}` })),
    files: parsed.files,
  });
  return { ok: true, errors: [], text: "" };
}
