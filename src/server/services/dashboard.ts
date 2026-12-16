import {
  getPlanForTask,
  getTask,
  getUser,
  listPlans,
  listProgress,
  listProjects,
  listTasks,
  listUsers,
} from "@/server/data/mock";
import type { PlanStatus, Priority, Source, TaskStatus } from "@/lib/types";

export interface DashboardData {
  steps: { done: number; total: number };
  statusCounts: Record<TaskStatus, number>;
  urgentOpen: number;
  projects: { key: string; name: string; total: number; done: number; active: number; percent: number }[];
  workload: { userId: string; name: string; firstName: string; done: number; open: number }[];
  attention: {
    code: string;
    title: string;
    kind: "BLOCKED" | "PLAN_REVIEW" | "CHANGES_REQUESTED";
    detail: string;
    assignee: string;
    priority: Priority;
  }[];
  activity: {
    id: string;
    code: string;
    title: string;
    summary: string;
    author: string;
    status: TaskStatus;
    source: Source;
    percent: number;
    createdAt: string;
  }[];
  plansByStatus: Record<PlanStatus, number>;
}

export function getDashboard(): DashboardData {
  const tasks = listTasks();
  const plans = listPlans();

  const steps = plans.flatMap((p) => p.steps);
  const statusCounts = {
    BACKLOG: 0, PLANNED: 0, IN_PROGRESS: 0, BLOCKED: 0, IN_REVIEW: 0, DONE: 0,
  } satisfies Record<TaskStatus, number>;
  for (const t of tasks) statusCounts[t.status]++;

  const plansByStatus = { DRAFT: 0, SUBMITTED: 0, APPROVED: 0, CHANGES_REQUESTED: 0 } satisfies Record<PlanStatus, number>;
  for (const p of plans) plansByStatus[p.status]++;

  const projects = listProjects().map((p) => {
    const own = tasks.filter((t) => t.projectId === p.id);
    const done = own.filter((t) => t.status === "DONE").length;
    return {
      key: p.key,
      name: p.name,
      total: own.length,
      done,
      active: own.filter((t) => !["DONE", "BACKLOG"].includes(t.status)).length,
      percent: own.length ? Math.round((done / own.length) * 100) : 0,
    };
  });

  const workload = listUsers()
    .filter((u) => u.role === "DEVELOPER" && u.isActive)
    .map((u) => {
      const own = tasks.filter((t) => t.assigneeId === u.id).flatMap((t) => getPlanForTask(t.id)?.steps ?? []);
      return {
        userId: u.id,
        name: u.name,
        firstName: u.name.split(" ")[0],
        done: own.filter((s) => s.isDone).length,
        open: own.filter((s) => !s.isDone).length,
      };
    });

  const attention: DashboardData["attention"] = [];
  for (const t of tasks) {
    const assignee = getUser(t.assigneeId)?.name ?? "Unassigned";
    const plan = getPlanForTask(t.id);
    if (t.status === "BLOCKED") {
      const latest = listProgress()
        .filter((g) => g.taskId === t.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      attention.push({ code: t.code, title: t.title, kind: "BLOCKED", detail: latest?.blockers ?? "Blocked", assignee, priority: t.priority });
    } else if (plan?.status === "SUBMITTED") {
      attention.push({ code: t.code, title: t.title, kind: "PLAN_REVIEW", detail: `${plan.steps.length} steps waiting for approval`, assignee, priority: t.priority });
    } else if (plan?.status === "CHANGES_REQUESTED") {
      attention.push({ code: t.code, title: t.title, kind: "CHANGES_REQUESTED", detail: plan.reviewNote ?? "", assignee, priority: t.priority });
    }
  }

  const activity = [...listProgress()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((g) => {
      const task = getTask(g.taskId);
      return {
        id: g.id,
        code: task?.code ?? "?",
        title: task?.title ?? "Unknown task",
        summary: g.completedWork,
        author: getUser(g.authorId)?.name ?? "Unknown",
        status: g.statusAfter,
        source: g.source,
        percent: g.percent,
        createdAt: g.createdAt,
      };
    });

  return {
    steps: { done: steps.filter((s) => s.isDone).length, total: steps.length },
    statusCounts,
    urgentOpen: tasks.filter((t) => t.priority === "URGENT" && t.status !== "DONE").length,
    projects,
    workload,
    attention,
    activity,
    plansByStatus,
  };
}

