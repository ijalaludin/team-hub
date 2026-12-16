// Task browser filters and their URL form. Plain module (no "use client") so server pages can parse searchParams
// with it: a server component importing a function from a client module gets a reference, not the function.
import { PRIORITIES, TASK_STATUSES, TASK_TYPES, type Priority, type TaskStatus, type TaskType } from "@/lib/types";

export type View = "board" | "list";
export const UNASSIGNED = "unassigned";

export interface Filters {
  query: string;
  project: string; // "ALL" or a project key
  type: TaskType | "ALL";
  priority: Priority | "ALL";
  assignee: string; // "ALL" | UNASSIGNED | a name
  status: TaskStatus | "ALL"; // list view only: the board already groups by status
}

export const NO_FILTERS: Filters = { query: "", project: "ALL", type: "ALL", priority: "ALL", assignee: "ALL", status: "ALL" };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const pick = <T extends string>(v: string, allowed: readonly T[]) => (allowed as readonly string[]).includes(v.toUpperCase()) ? (v.toUpperCase() as T) : undefined;

/** Reads ?view=&q=&project=&type=&priority=&assignee=&status= ; unknown values fall back to defaults. */
export function parseTaskParams(params: Params, defaultView: View): { view: View; filters: Filters } {
  const view = one(params.view) === "list" ? "list" : one(params.view) === "board" ? "board" : defaultView;
  return {
    view,
    filters: {
      query: one(params.q).slice(0, 100),
      project: one(params.project).toUpperCase() || "ALL",
      type: pick(one(params.type), TASK_TYPES) ?? "ALL",
      priority: pick(one(params.priority), PRIORITIES) ?? "ALL",
      assignee: one(params.assignee) || "ALL",
      status: pick(one(params.status), TASK_STATUSES) ?? "ALL",
    },
  };
}

/** The query string for a view and filters, leaving out defaults. */
export function toTaskQuery(view: View, defaultView: View, f: Filters): string {
  const q = new URLSearchParams();
  if (view !== defaultView) q.set("view", view);
  if (f.query.trim()) q.set("q", f.query.trim());
  if (f.project !== "ALL") q.set("project", f.project);
  if (f.type !== "ALL") q.set("type", f.type.toLowerCase());
  if (f.priority !== "ALL") q.set("priority", f.priority.toLowerCase());
  if (f.assignee !== "ALL") q.set("assignee", f.assignee);
  if (f.status !== "ALL" && view === "list") q.set("status", f.status.toLowerCase());
  const s = q.toString();
  return s ? `?${s}` : "";
}
