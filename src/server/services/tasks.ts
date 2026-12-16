// Proposing and creating tasks (BLUEPRINT §3, §7 POST /projects/{key}/tasks, module: tasks).
// A developer's proposal lands in BACKLOG, unassigned, MEDIUM priority. A Team Lead or the project's owner may also
// assign it (status PLANNED, with a working branch), set priority and a due date. Assigning and reassigning
// existing tasks, and their helpers, are below. Plain validation for now; zod replaces it with the API.
import { addTask, getProject, getUser, listProjects, listTasks, listUsers, patchTask } from "@/server/data/mock";
import { canAssign, canManageHelpers, canManageProject, canPlan, memberChoices } from "@/server/services/access";
import { normaliseScope, repoLabel, splitScope } from "@/lib/repos";
import { TICKET, normaliseTicket, parseMondayUrl } from "@/lib/monday";
import { taskBranch } from "@/lib/branch";
import { PRIORITIES, TASK_TYPES, type Priority, type Task, type TaskStatus, type TaskType, type User } from "@/lib/types";

const ACTIVE = (s: TaskStatus) => s !== "DONE" && s !== "BACKLOG";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const LIMITS = { title: [5, 120], description: [10, 4000], paths: 30 } as const;

export interface ProposeProject {
  key: string;
  name: string;
  nextCode: string;
  openTasks: { code: string; title: string; status: TaskStatus }[]; // candidates for "depends on"
  ownedPaths: { path: string; code: string }[]; // scope of active tasks ("repo:path"), to warn about overlaps
  canAssign: boolean; // Team Lead, or this project's owner
  repos: { id: string; name: string; label: string }[];
}

export interface ProposeFormData {
  projects: ProposeProject[];
  assignees: { id: string; name: string }[];
  canAssign: boolean; // Team Lead (any project); project owners get it per project
  today: string; // YYYY-MM-DD (UTC), earliest due date
  limits: typeof LIMITS;
}

export function getProposeFormData(user: User, now = new Date()): ProposeFormData {
  const tasks = listTasks();
  return {
    projects: listProjects().map((p) => {
      const own = tasks.filter((t) => t.projectId === p.id);
      return {
        key: p.key,
        name: p.name,
        nextCode: `${p.key}-${Math.max(0, ...own.map((t) => t.number)) + 1}`,
        openTasks: own.filter((t) => t.status !== "DONE").map((t) => ({ code: t.code, title: t.title, status: t.status })),
        ownedPaths: own.filter((t) => ACTIVE(t.status)).flatMap((t) => t.scope.map((path) => ({ path, code: t.code }))),
        canAssign: canManageProject(user, p),
        repos: p.repos.map((r) => ({ id: r.id, name: r.name, label: repoLabel(r.url) })),
      };
    }),
    assignees: memberChoices(),
    canAssign: user.role === "TEAM_LEAD",
    today: now.toISOString().slice(0, 10),
    limits: LIMITS,
  };
}

export type ProposeField = "ticket" | "project" | "title" | "type" | "description" | "repoIds" | "scope" | "dependsOn" | "mondayUrl" | "assigneeId" | "priority" | "dueDate";

export interface ProposeValues {
  project: string;
  title: string;
  type: string;
  description: string;
  repoIds: string[]; // repositories the task changes
  scope: string; // one path per line
  dependsOn: string[];
  mondayUrl: string;
  ticket: string; // AT-123456, filled from the monday.com item
  assigneeId: string;
  priority: string;
  dueDate: string;
}

export type ProposeResult =
  | { ok: true; code: string }
  | { ok: false; errors: Partial<Record<ProposeField, string>>; values: ProposeValues };

export function readProposeValues(form: FormData): ProposeValues {
  const s = (k: string) => String(form.get(k) ?? "");
  return {
    project: s("project").trim().toUpperCase(),
    title: s("title").trim().replace(/\s+/g, " "),
    type: s("type"),
    description: s("description").trim(),
    repoIds: form.getAll("repoIds").map(String),
    scope: s("scope"),
    dependsOn: form.getAll("dependsOn").map(String),
    mondayUrl: s("mondayUrl").trim(),
    ticket: normaliseTicket(s("ticket")),
    assigneeId: s("assigneeId"),
    priority: s("priority") || "MEDIUM",
    dueDate: s("dueDate"),
  };
}

const validPath = (p: string) => !/\s/.test(p) && !p.startsWith("/") && !p.includes("\\") && !p.split("/").includes("..") && p.length > 0 && p.length <= 200;

export function parseScope(text: string): string[] {
  return [...new Set(text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];
}

export function createTask(user: User, v: ProposeValues, now = new Date()): ProposeResult {
  const errors: Partial<Record<ProposeField, string>> = {};
  const all = listTasks();
  const project = listProjects().find((p) => p.key === v.project);
  if (!project) errors.project = "Choose a project.";

  if (v.title.length < LIMITS.title[0]) errors.title = `Give it a title of at least ${LIMITS.title[0]} characters.`;
  else if (v.title.length > LIMITS.title[1]) errors.title = `Keep the title under ${LIMITS.title[1]} characters.`;
  else if (project) {
    const twin = all.find((t) => t.projectId === project.id && t.status !== "DONE" && t.title.toLowerCase() === v.title.toLowerCase());
    if (twin) errors.title = `${twin.code} already has this title.`;
  }

  if (!TASK_TYPES.includes(v.type as TaskType)) errors.type = "Choose a type.";

  // The form no longer asks for a description (the monday.com item holds the detail); one sent anyway is capped.
  if (v.description.length > LIMITS.description[1]) errors.description = `Keep it under ${LIMITS.description[1]} characters.`;

  // Repositories: ticked explicitly, even when the project has only one.
  const repoIds = (project?.repos ?? []).filter((r) => v.repoIds.includes(r.id)).map((r) => r.id);
  if (project && !repoIds.length) errors.repoIds = "Tick the repositories this task changes.";
  const repoNames = (project?.repos ?? []).filter((r) => repoIds.includes(r.id)).map((r) => r.name);

  const lines = parseScope(v.scope);
  const badPath = lines.find((l) => !validPath(splitScope(l).path));
  let scope: string[] = [];
  if (lines.length > LIMITS.paths) errors.scope = `List at most ${LIMITS.paths} paths.`;
  else if (badPath) errors.scope = `"${badPath}" isn't a valid path: use repo-relative paths with forward slashes, like src/server/auth/**.`;
  else if (!errors.repoIds) {
    const n = normaliseScope(lines, repoNames);
    if (n.error) errors.scope = n.error;
    scope = n.paths;
  }

  const byCode = new Map(all.map((t) => [t.code, t]));
  const badDep = v.dependsOn.find((c) => byCode.get(c)?.projectId !== project?.id);
  if (badDep) errors.dependsOn = `${badDep} isn't a task in this project.`;

  // The monday.com item (required): stored in its canonical form, and linked to one task only.
  const monday = v.mondayUrl ? parseMondayUrl(v.mondayUrl) : null;
  if (!v.mondayUrl) errors.mondayUrl = "Paste the task's monday.com item link. Every task starts from one.";
  else if (!monday) errors.mondayUrl = "Paste the item's link, like https://yourteam.monday.com/boards/123/pulses/456.";
  else if (monday) {
    const linked = all.find((t) => t.mondayUrl && parseMondayUrl(t.mondayUrl)?.itemId === monday.itemId);
    if (linked) errors.mondayUrl = `${linked.code} already links this monday.com item.`;
  }
  // Its ticket number (required) names the branch, feature/AT-123456: one task per ticket.
  if (!v.ticket) errors.ticket = "Add the ticket number, like AT-123456. It's filled in from the monday.com item when connected.";
  else if (!TICKET.test(v.ticket)) errors.ticket = "Write the ticket number like AT-123456.";
  else if (v.ticket) {
    const twin = all.find((t) => t.ticket === v.ticket);
    if (twin) errors.ticket = `${twin.code} already has ticket ${v.ticket}.`;
  }

  // Team Lead or the project's owner only; anyone else's values for these are ignored.
  const lead = canManageProject(user, project);
  let assigneeId: string | null = null;
  let priority: Priority = "MEDIUM";
  let dueDate: string | null = null;
  if (lead) {
    if (v.assigneeId) {
      if (listUsers().some((u) => u.id === v.assigneeId && u.isActive)) assigneeId = v.assigneeId;
      else errors.assigneeId = "Choose an active team member.";
    }
    if (PRIORITIES.includes(v.priority as Priority)) priority = v.priority as Priority;
    else errors.priority = "Choose a priority.";
    if (v.dueDate) {
      if (!DATE.test(v.dueDate) || Number.isNaN(Date.parse(v.dueDate))) errors.dueDate = "Pick a date.";
      else if (v.dueDate < now.toISOString().slice(0, 10)) errors.dueDate = "The due date is in the past.";
      else dueDate = v.dueDate;
    }
  }

  const status: TaskStatus = assigneeId ? "PLANNED" : "BACKLOG";
  // Two active tasks may not own the same path (check-mock enforces this too).
  if (project && status !== "BACKLOG" && !errors.scope) {
    const owner = all.find((t) => t.projectId === project.id && ACTIVE(t.status) && t.scope.some((p) => scope.includes(p)));
    if (owner) {
      const path = owner.scope.find((p) => scope.includes(p));
      errors.scope = `${owner.code} already owns "${path}". Narrow the path, or leave the task unassigned for now.`;
    }
  }

  if (!project || Object.keys(errors).length) return { ok: false, errors, values: v };

  const number = Math.max(0, ...all.filter((t) => t.projectId === project.id).map((t) => t.number)) + 1;
  const code = `${project.key}-${number}`;
  const stamp = now.toISOString().replace(/\.\d{3}Z$/, "Z");
  const task: Task = {
    id: `tsk_new_${code.toLowerCase().replace("-", "")}_${now.getTime().toString(36)}`,
    projectId: project.id,
    number,
    code,
    title: v.title,
    description: v.description,
    type: v.type as TaskType,
    status,
    priority,
    assigneeId,
    helperIds: [],
    createdById: user.id,
    dueDate,
    repoIds,
    scope,
    dependsOn: [...new Set(v.dependsOn)],
    branch: assigneeId ? taskBranch({ ticket: v.ticket || null, code, type: v.type as TaskType, title: v.title }) : null,
    mondayUrl: monday?.url ?? null,
    ticket: v.ticket || null,
    createdAt: stamp,
    updatedAt: stamp,
  };
  addTask(task);
  return { ok: true, code };
}

export const projectExists = (key: string) => listProjects().some((p) => p.key === key.toUpperCase());

// ---------- Assigning and helpers ----------

export type PeopleResult = { ok: true; message: string } | { ok: false; error: string };
export const MAX_HELPERS = 5;

/**
 * Assign, reassign or unassign a task (the project owner or a Team Lead). Assigning a BACKLOG task plans it:
 * status PLANNED and a working branch. Unassigning sends a not-yet-started task back to BACKLOG; a task already
 * in progress must be handed to someone else instead, and an unassigned task has no helpers. The new assignee
 * stops being a helper.
 */
export function assignTask(user: User, code: string, assigneeId: string, now = new Date()): PeopleResult {
  const all = listTasks();
  const task = all.find((t) => t.code === code.toUpperCase());
  if (!task) return { ok: false, error: "This task no longer exists." };
  if (!canAssign(user, task)) return { ok: false, error: "Only the project owner or a Team Lead can assign this task." };
  if (task.status === "DONE") return { ok: false, error: "The task is done. Reopen it by posting progress before reassigning." };
  const stamp = now.toISOString().replace(/\.\d{3}Z$/, "Z");

  if (!assigneeId) {
    if (!task.assigneeId) return { ok: false, error: "The task is already unassigned." };
    if (task.status !== "PLANNED" && task.status !== "BACKLOG") {
      return { ok: false, error: "Work has started on it, so hand it to someone else instead of leaving it unassigned." };
    }
    patchTask(task.id, { assigneeId: null, helperIds: [], status: "BACKLOG", updatedAt: stamp });
    return { ok: true, message: `${task.code} is unassigned and back in the backlog${task.helperIds.length ? ", without helpers" : ""}.` };
  }

  const person = getUser(assigneeId);
  if (!person || !person.isActive) return { ok: false, error: "Choose an active team member." };
  if (task.assigneeId === person.id) return { ok: false, error: `${person.name} already has this task.` };

  const planning = task.status === "BACKLOG";
  if (planning && task.scope.length) {
    // Planning makes the task active, and two active tasks may not own the same path.
    const clash = all.find((t) => t.id !== task.id && t.projectId === task.projectId && ACTIVE(t.status) && t.scope.some((p) => task.scope.includes(p)));
    if (clash) {
      const path = clash.scope.find((p) => task.scope.includes(p));
      return { ok: false, error: `${clash.code} already owns "${path}". Finish or narrow that task first.` };
    }
  }
  patchTask(task.id, {
    assigneeId: person.id,
    helperIds: task.helperIds.filter((id) => id !== person.id),
    ...(planning ? { status: "PLANNED" as const } : {}),
    branch: task.branch ?? taskBranch(task),
    updatedAt: stamp,
  });
  const verb = task.assigneeId ? "reassigned to" : "assigned to";
  return { ok: true, message: `${task.code} ${verb} ${person.name}${planning ? " and planned" : ""}.` };
}

/** Add or remove a helper (the assignee, the project owner or a Team Lead). */
export function changeHelper(user: User, code: string, helperId: string, add: boolean, now = new Date()): PeopleResult {
  const task = listTasks().find((t) => t.code === code.toUpperCase());
  if (!task) return { ok: false, error: "This task no longer exists." };
  if (!canManageHelpers(user, task)) return { ok: false, error: "Only the assignee, the project owner or a Team Lead can change helpers." };
  const person = getUser(helperId);
  if (!person) return { ok: false, error: "Choose a team member." };
  const stamp = now.toISOString().replace(/\.\d{3}Z$/, "Z");

  if (!add) {
    if (!task.helperIds.includes(person.id)) return { ok: false, error: `${person.name} isn't helping on this task.` };
    patchTask(task.id, { helperIds: task.helperIds.filter((id) => id !== person.id), updatedAt: stamp });
    return { ok: true, message: `${person.name} no longer helps on ${task.code}.` };
  }
  if (task.status === "DONE") return { ok: false, error: "The task is done, so it needs no more help." };
  if (!task.assigneeId) return { ok: false, error: "Assign the task first: helpers work with its assignee." };
  if (!person.isActive) return { ok: false, error: "Choose an active team member." };
  if (person.id === task.assigneeId) return { ok: false, error: `${person.name} is the assignee.` };
  if (task.helperIds.includes(person.id)) return { ok: false, error: `${person.name} already helps on this task.` };
  if (task.helperIds.length >= MAX_HELPERS) return { ok: false, error: `A task can have at most ${MAX_HELPERS} helpers.` };
  patchTask(task.id, { helperIds: [...task.helperIds, person.id], updatedAt: stamp });
  return { ok: true, message: `${person.name} now helps on ${task.code}.` };
}

/** Who can be picked, and what the viewer may change, for the task page's People card. */
export interface TaskPeople {
  owner: { id: string; name: string } | null; // the project's owner
  assignee: { id: string; name: string } | null;
  helpers: { id: string; name: string }[];
  candidates: { id: string; name: string }[]; // active members
  canAssign: boolean;
  canUnassign: boolean; // not started yet
  canManageHelpers: boolean;
  done: boolean;
}

export function getTaskPeople(user: User, code: string): TaskPeople | null {
  const task = listTasks().find((t) => t.code === code.toUpperCase());
  if (!task) return null;
  const project = getProject(task.projectId);
  const named = (id: string | null) => {
    const u = getUser(id);
    return u ? { id: u.id, name: u.name } : null;
  };
  return {
    owner: named(project?.ownerId ?? null),
    assignee: named(task.assigneeId),
    helpers: task.helperIds.map(named).filter((x): x is { id: string; name: string } => !!x),
    candidates: memberChoices(),
    canAssign: canAssign(user, task) && task.status !== "DONE",
    canUnassign: !!task.assigneeId && (task.status === "PLANNED" || task.status === "BACKLOG"),
    canManageHelpers: canManageHelpers(user, task) && task.status !== "DONE",
    done: task.status === "DONE",
  };
}

// ---------- Repositories of a task ----------

/**
 * Change which of the project's repositories a task touches (the assignee, the project owner or a Team Lead).
 * Dropping a repository drops the task's owned paths in it; the branch name stays the same everywhere.
 */
export function setTaskRepos(user: User, code: string, repoIds: string[], now = new Date()): PeopleResult {
  const task = listTasks().find((t) => t.code === code.toUpperCase());
  if (!task) return { ok: false, error: "This task no longer exists." };
  if (!canPlan(user, task)) return { ok: false, error: "Only the assignee, the project owner or a Team Lead can change the task's repositories." };
  if (task.status === "DONE") return { ok: false, error: "The task is done." };
  const project = getProject(task.projectId);
  const chosen = (project?.repos ?? []).filter((r) => repoIds.includes(r.id));
  if (!chosen.length) return { ok: false, error: "Keep at least one repository." };
  const same = chosen.length === task.repoIds.length && chosen.every((r) => task.repoIds.includes(r.id));
  if (same) return { ok: false, error: "Nothing changed." };
  const names = chosen.map((r) => r.name);
  const scope = task.scope.filter((s) => names.includes(splitScope(s).repo ?? ""));
  const dropped = task.scope.length - scope.length;
  patchTask(task.id, { repoIds: chosen.map((r) => r.id), scope, updatedAt: now.toISOString().replace(/\.\d{3}Z$/, "Z") });
  return {
    ok: true,
    message: `${task.code} now changes ${names.join(", ")}${dropped ? `; ${dropped} owned ${dropped === 1 ? "path" : "paths"} in removed repositories dropped` : ""}.`,
  };
}
