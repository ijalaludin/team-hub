// Project and task views for the Projects pages (BLUEPRINT §5, module: tasks).
// Returns plain, serialisable view models: dates are formatted here so server and client render the same text.
import { sortPlanFiles } from "@/lib/planFormat";
import { MAX_REPOS, REPO_NAME, repoLabel } from "@/lib/repos";
import { canManageProject, memberChoices } from "@/server/services/access";
import { addProject, getPlanForTask, getProject, getUser, listCommitsForTask, listProgress, listProjects, listTasks, listUsers, patchProject } from "@/server/data/mock";
import {
  TASK_STATUSES,
  type PlanFile,
  type PlanStatus,
  type Priority,
  type ProgressUpdate,
  type Source,
  type Project,
  type Repository,
  type Task,
  type TaskStatus,
  type TaskType,
  type User,
} from "@/lib/types";

const OPEN = (s: TaskStatus) => s !== "DONE";
const ACTIVE = (s: TaskStatus) => s !== "DONE" && s !== "BACKLOG";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const longDayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Whole days from today to a due date: negative = past. Due dates are calendar days, so "today" is the
 *  server's local date (in UTC the day can lag or lead the team's day by one). */
function daysFromToday(isoDate: string, now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`) - today) / 86_400_000);
}

export interface Due {
  label: string; // "11 Dec"
  tone: "overdue" | "soon" | "later";
  note: string; // "Overdue by 2 days", "Due today", "Due in 3 days", "Due 8 Jan"
}

function dueOf(isoDate: string | null, status: TaskStatus): Due | null {
  if (!isoDate || status === "DONE") return null;
  const d = daysFromToday(isoDate);
  const label = dayFormat.format(new Date(isoDate));
  if (d < 0) return { label, tone: "overdue", note: `Overdue by ${-d} ${-d === 1 ? "day" : "days"}` };
  if (d === 0) return { label, tone: "soon", note: "Due today" };
  if (d <= 7) return { label, tone: "soon", note: `Due in ${d} ${d === 1 ? "day" : "days"}` };
  return { label, tone: "later", note: `Due ${label}` };
}

// ---------- Project list ----------

export interface RepoView {
  id: string;
  name: string;
  url: string;
  label: string; // github.com/acme/web
  defaultBranch: string;
  tasks: number; // tasks that change it
}

export interface ProjectSummary {
  key: string;
  name: string;
  description: string;
  repos: RepoView[];
  createdLabel: string;
  total: number;
  done: number;
  percent: number;
  active: number;
  blocked: number;
  backlog: number;
  statusCounts: Record<TaskStatus, number>;
  members: string[]; // names of people with tasks assigned or helping
  owner: string | null; // the project owner's name
  ownerId: string | null;
  nextDue: { code: string; title: string; due: Due } | null;
}

export function listProjectSummaries(): ProjectSummary[] {
  const tasks = listTasks();
  return listProjects().map((p) => {
    const own = tasks.filter((t) => t.projectId === p.id);
    const statusCounts = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0])) as Record<TaskStatus, number>;
    for (const t of own) statusCounts[t.status]++;
    const done = statusCounts.DONE;
    const members = [...new Set(own.flatMap((t) => [t.assigneeId, ...t.helperIds]).map((id) => getUser(id)?.name).filter((n): n is string => !!n))];
    const upcoming = own
      .filter((t) => t.dueDate && OPEN(t.status))
      .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))[0];
    const nextDueDate = upcoming ? dueOf(upcoming.dueDate, upcoming.status) : null;
    return {
      key: p.key,
      name: p.name,
      description: p.description,
      repos: p.repos.map((r) => ({ ...r, label: repoLabel(r.url), tasks: own.filter((t) => t.repoIds.includes(r.id)).length })),
      createdLabel: longDayFormat.format(new Date(p.createdAt)),
      total: own.length,
      done,
      percent: own.length ? Math.round((done / own.length) * 100) : 0,
      active: own.filter((t) => ACTIVE(t.status)).length,
      blocked: statusCounts.BLOCKED,
      backlog: statusCounts.BACKLOG,
      statusCounts,
      members,
      owner: getUser(p.ownerId)?.name ?? null,
      ownerId: p.ownerId,
      nextDue: upcoming && nextDueDate ? { code: upcoming.code, title: upcoming.title, due: nextDueDate } : null,
    };
  });
}

// ---------- Task cards (board and list) ----------

export interface TaskCardData {
  code: string;
  number: number;
  projectKey: string;
  title: string;
  type: TaskType;
  status: TaskStatus;
  priority: Priority;
  assignee: string | null;
  helpers: string[]; // names
  due: Due | null;
  plan: { status: PlanStatus; done: number; total: number } | null;
  scopeCount: number;
  waitingOn: string[]; // dependencies that are not DONE yet (a warning, not a lock: BLUEPRINT §4)
}

function toCard(t: Task, byCode: Map<string, Task>): TaskCardData {
  const plan = getPlanForTask(t.id);
  return {
    code: t.code,
    number: t.number,
    projectKey: t.code.split("-")[0],
    title: t.title,
    type: t.type,
    status: t.status,
    priority: t.priority,
    assignee: getUser(t.assigneeId)?.name ?? null,
    helpers: t.helperIds.map((id) => getUser(id)?.name).filter((n): n is string => !!n),
    due: dueOf(t.dueDate, t.status),
    plan: plan ? { status: plan.status, done: plan.steps.filter((s) => s.isDone).length, total: plan.steps.length } : null,
    scopeCount: t.scope.length,
    waitingOn: t.dependsOn.filter((code) => byCode.get(code)?.status !== "DONE"),
  };
}

/** Everyone on the tasks, assignees and helpers, for the "Person" filter. */
const assigneesOf = (tasks: TaskCardData[]) =>
  [...new Set(tasks.flatMap((t) => [t.assignee, ...t.helpers]).filter((n): n is string => !!n))].sort();

export interface ProjectBoard {
  project: ProjectSummary;
  tasks: TaskCardData[];
  assignees: string[]; // for the assignee filter
}

export function getProjectBoard(key: string): ProjectBoard | null {
  const project = listProjectSummaries().find((p) => p.key === key.toUpperCase());
  const source = listProjects().find((p) => p.key === key.toUpperCase());
  if (!project || !source) return null;

  const all = listTasks();
  const byCode = new Map(all.map((t) => [t.code, t]));
  const tasks = all
    .filter((t) => t.projectId === source.id)
    .sort((a, b) => a.number - b.number)
    .map((t) => toCard(t, byCode));
  return { project, tasks, assignees: assigneesOf(tasks) };
}

export interface AllTasks {
  tasks: TaskCardData[];
  assignees: string[];
  projects: { key: string; name: string }[];
}

/** Every task across projects, grouped by project order then task number. */
export function listAllTasks(): AllTasks {
  const projects = listProjects();
  const order = new Map(projects.map((p, i) => [p.id, i]));
  const all = listTasks();
  const byCode = new Map(all.map((t) => [t.code, t]));
  const tasks = [...all]
    .sort((a, b) => (order.get(a.projectId) ?? 0) - (order.get(b.projectId) ?? 0) || a.number - b.number)
    .map((t) => toCard(t, byCode));
  return { tasks, assignees: assigneesOf(tasks), projects: projects.map((p) => ({ key: p.key, name: p.name })) };
}

// ---------- One task in full ----------

export interface TaskLink {
  code: string;
  title: string;
  status: TaskStatus;
}

export interface ProgressEntry {
  id: string;
  author: string;
  source: Source;
  statusAfter: TaskStatus;
  percent: number;
  completedWork: string;
  pendingWork: string;
  blockers: string | null;
  filesModified: string | null;
  dbChanges: string | null;
  apiChanges: string | null;
  testResults: string | null;
  when: string; // "9 Dec 2026, 3:40 pm UTC"
}

export interface CommitEntry {
  sha: string;
  shortSha: string;
  url: string;
  message: string;
  author: string;
  repo: string; // repository name
  when: string;
  additions: number;
  deletions: number;
  filesChanged: number;
}

/** One repository a task changes, with the task branch's links in it. */
export interface TaskRepo {
  id: string;
  name: string;
  url: string;
  label: string;
  defaultBranch: string;
  branchUrl: string | null;
  compareUrl: string | null; // default branch ... working branch
  commits: number;
}

/** Where the work happens: repositories, branch, monday.com ticket and the commits recorded for the task. */
export interface TaskCode {
  repos: TaskRepo[]; // the task's repositories, in project order
  branch: string | null; // same name in every repository
  ticket: string | null; // monday.com ticket number (AT-123456); the branch and commits name it
  monday: { url: string; itemId: string } | null;
  commits: CommitEntry[]; // newest first
  totals: { additions: number; deletions: number };
}

export interface TaskDetail {
  card: TaskCardData;
  description: string;
  scope: string[];
  createdBy: string;
  createdLabel: string;
  updatedLabel: string;
  dueLong: string | null;
  project: { key: string; name: string; repos: { id: string; name: string; label: string }[] };
  plan: {
    overview: string;
    status: PlanStatus;
    version: number;
    reviewNote: string | null;
    approvedBy: string | null;
    approvedLabel: string | null;
    updatedLabel: string;
    steps: { order: number; title: string; detail: string | null; isDone: boolean }[];
    files: PlanFile[]; // in the standard order (sortPlanFiles)
  } | null;
  code: TaskCode;
  dependsOn: TaskLink[];
  blocks: TaskLink[]; // tasks that list this one as a dependency
  otherOwned: { code: string; title: string; assignee: string | null; paths: string[] }[]; // other active tasks' scope
  progress: ProgressEntry[]; // newest first
  percent: number; // from the latest progress update, 100 when DONE
}

const whenFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC",
});

/** One progress report as shown in a timeline (task page and the Progress page). */
export function toProgressEntry(g: ProgressUpdate): ProgressEntry {
  return {
    id: g.id,
    author: getUser(g.authorId)?.name ?? "Unknown",
    source: g.source,
    statusAfter: g.statusAfter,
    percent: g.percent,
    completedWork: g.completedWork,
    pendingWork: g.pendingWork,
    blockers: g.blockers,
    filesModified: g.filesModified,
    dbChanges: g.dbChanges,
    apiChanges: g.apiChanges,
    testResults: g.testResults,
    when: `${whenFormat.format(new Date(g.createdAt))} UTC`,
  };
}

// Links assume a GitHub-style host (…/tree, …/compare, …/commit), like the repository addresses in the data.
function toTaskCode(t: Task, project: Project): TaskCode {
  const repos = project.repos.filter((r) => t.repoIds.includes(r.id));
  const fallback = repos[0] ?? project.repos[0];
  const raw = listCommitsForTask(t.id);
  const repoOf = (id: string | null) => project.repos.find((r) => r.id === id) ?? fallback;
  const commits = raw.map<CommitEntry>((c) => ({
    sha: c.sha,
    shortSha: c.sha.slice(0, 7),
    url: `${(repoOf(c.repoId)?.url ?? "").replace(/\/+$/, "")}/commit/${c.sha}`,
    message: c.message,
    author: getUser(c.authorId)?.name ?? "Unknown",
    repo: repoOf(c.repoId)?.name ?? "",
    when: `${whenFormat.format(new Date(c.committedAt))} UTC`,
    additions: c.additions,
    deletions: c.deletions,
    filesChanged: c.filesChanged,
  }));
  const itemId = t.mondayUrl?.match(/\/pulses\/(\d+)/)?.[1];
  return {
    repos: repos.map((r) => {
      const url = r.url.replace(/\/+$/, "");
      return {
        id: r.id,
        name: r.name,
        url,
        label: repoLabel(url),
        defaultBranch: r.defaultBranch,
        branchUrl: t.branch ? `${url}/tree/${encodeURI(t.branch)}` : null,
        compareUrl: t.branch ? `${url}/compare/${encodeURI(r.defaultBranch)}...${encodeURI(t.branch)}` : null,
        commits: raw.filter((c) => repoOf(c.repoId)?.id === r.id).length,
      };
    }),
    branch: t.branch,
    ticket: t.ticket,
    monday: t.mondayUrl && itemId ? { url: t.mondayUrl, itemId } : null,
    commits,
    totals: {
      additions: commits.reduce((n, c) => n + c.additions, 0),
      deletions: commits.reduce((n, c) => n + c.deletions, 0),
    },
  };
}

export function getTaskDetail(code: string): TaskDetail | null {
  const all = listTasks();
  const byCode = new Map(all.map((t) => [t.code, t]));
  const t = byCode.get(code.toUpperCase());
  if (!t) return null;
  const project = getProject(t.projectId);
  if (!project) return null;
  const link = (x: Task): TaskLink => ({ code: x.code, title: x.title, status: x.status });
  const plan = getPlanForTask(t.id);
  const progress = listProgress()
    .filter((g) => g.taskId === t.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toProgressEntry);

  return {
    card: toCard(t, byCode),
    description: t.description,
    scope: t.scope,
    createdBy: getUser(t.createdById)?.name ?? "Unknown",
    createdLabel: longDayFormat.format(new Date(t.createdAt)),
    updatedLabel: longDayFormat.format(new Date(t.updatedAt)),
    dueLong: t.dueDate ? longDayFormat.format(new Date(t.dueDate)) : null,
    project: { key: project.key, name: project.name, repos: project.repos.map((r) => ({ id: r.id, name: r.name, label: repoLabel(r.url) })) },
    plan: plan
      ? {
          overview: plan.overview,
          status: plan.status,
          version: plan.version,
          reviewNote: plan.reviewNote,
          approvedBy: getUser(plan.approvedById)?.name ?? null,
          approvedLabel: plan.approvedAt ? longDayFormat.format(new Date(plan.approvedAt)) : null,
          updatedLabel: longDayFormat.format(new Date(plan.updatedAt)),
          steps: [...plan.steps].sort((a, b) => a.order - b.order).map(({ order, title, detail, isDone }) => ({ order, title, detail, isDone })),
          files: sortPlanFiles(plan.files),
        }
      : null,
    code: toTaskCode(t, project),
    dependsOn: t.dependsOn.map((c) => byCode.get(c)).filter((x): x is Task => !!x).map(link),
    blocks: all.filter((x) => x.dependsOn.includes(t.code)).map(link),
    otherOwned: all
      .filter((x) => x.id !== t.id && x.projectId === t.projectId && ACTIVE(x.status) && x.scope.length > 0)
      .map((x) => ({ code: x.code, title: x.title, assignee: getUser(x.assigneeId)?.name ?? null, paths: x.scope })),
    progress,
    percent: t.status === "DONE" ? 100 : (progress[0]?.percent ?? 0),
  };
}

// ---- Creating a project (Team Lead only, BLUEPRINT §3) ----

export type ProjectField = "key" | "name" | "description" | "repos" | "ownerId";
export interface RepoValues {
  name: string;
  url: string;
  defaultBranch: string;
}
export interface ProjectValues {
  key: string;
  name: string;
  description: string;
  repos: RepoValues[];
  ownerId: string;
}
export type CreateProjectResult =
  | { ok: true; key: string }
  | { ok: false; errors: Partial<Record<ProjectField | "form", string>>; values: ProjectValues };

/** Repository rows come as parallel repoName / repoUrl / repoBranch fields; fully empty rows are dropped. */
export function readRepoRows(form: FormData): RepoValues[] {
  const names = form.getAll("repoName").map((x) => String(x).trim().toLowerCase());
  const urls = form.getAll("repoUrl").map((x) => String(x).trim().replace(/\/+$/, ""));
  const branches = form.getAll("repoBranch").map((x) => String(x).trim());
  return urls
    .map((url, i) => ({ name: names[i] ?? "", url, defaultBranch: branches[i] || "main" }))
    .filter((r) => r.name || r.url);
}

export function readProjectValues(form: FormData): ProjectValues {
  const s = (k: string) => String(form.get(k) ?? "").trim();
  return {
    key: s("key").toUpperCase(),
    name: s("name").replace(/\s+/g, " "),
    description: s("description"),
    repos: readRepoRows(form),
    ownerId: s("ownerId"),
  };
}

/** The first problem with one repository row, given the names already taken in the project. */
function repoError(r: RepoValues, taken: string[], row?: number): string | null {
  const at = row === undefined ? "" : `Repository ${row + 1}: `;
  if (!REPO_NAME.test(r.name)) return `${at}give it a short name of lowercase letters, digits and dashes, like web or api.`;
  if (taken.includes(r.name)) return `${at}the name ${r.name} is already used in this project.`;
  let url: URL | null = null;
  try {
    url = new URL(r.url);
  } catch {}
  if (!url || !/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) {
    return `${at}paste its web address, like https://github.com/acme/${r.name || "web"}.`;
  }
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(r.defaultBranch) || r.defaultBranch.includes("..")) return `${at}use a default branch name like main.`;
  return null;
}

const newRepoId = (projectId: string, name: string, now: Date) => `${projectId}_${name}_${now.getTime().toString(36)}`;

export function createProject(user: User, v: ProjectValues, now = new Date()): CreateProjectResult {
  if (user.role !== "TEAM_LEAD") return { ok: false, errors: { form: "Only a Team Lead can create projects." }, values: v };
  const errors: Partial<Record<ProjectField, string>> = {};
  const all = listProjects();

  if (!/^[A-Z]{2,6}$/.test(v.key)) errors.key = "Use 2 to 6 letters, like TH. Task codes start with it (TH-1).";
  else if (all.some((p) => p.key === v.key)) errors.key = `${v.key} is already used.`;

  if (v.name.length < 2 || v.name.length > 60) errors.name = "Give it a name of 2 to 60 characters.";
  else if (all.some((p) => p.name.toLowerCase() === v.name.toLowerCase())) errors.name = "A project already has this name.";

  if (v.description.length > 500) errors.description = "Keep it under 500 characters.";

  if (!v.repos.length) errors.repos = "Add at least one repository.";
  else if (v.repos.length > MAX_REPOS) errors.repos = `A project can have at most ${MAX_REPOS} repositories.`;
  else {
    for (let i = 0; i < v.repos.length && !errors.repos; i++) {
      const e = repoError(v.repos[i], v.repos.slice(0, i).map((r) => r.name), v.repos.length > 1 ? i : undefined);
      if (e) errors.repos = e;
    }
  }

  if (v.ownerId && !listUsers().some((u) => u.id === v.ownerId && u.isActive)) errors.ownerId = "Choose an active team member.";

  if (Object.keys(errors).length) return { ok: false, errors, values: v };
  const id = `prj_${v.key.toLowerCase()}_${now.getTime().toString(36)}`;
  addProject({
    id,
    key: v.key,
    name: v.name,
    description: v.description,
    repos: v.repos.map((r) => ({ id: newRepoId(id, r.name, now), ...r })),
    ownerId: v.ownerId || null,
    createdById: user.id,
    createdAt: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
  });
  return { ok: true, key: v.key };
}

// ---- Repositories of an existing project (Team Lead or the project owner) ----

export type RepoResult = { ok: true; message: string } | { ok: false; error: string; values?: RepoValues };

export function addRepository(user: User, key: string, r: RepoValues, now = new Date()): RepoResult {
  const project = listProjects().find((p) => p.key === key.toUpperCase());
  if (!project) return { ok: false, error: "This project no longer exists." };
  if (!canManageProject(user, project)) return { ok: false, error: "Only the project owner or a Team Lead can add repositories.", values: r };
  if (project.repos.length >= MAX_REPOS) return { ok: false, error: `A project can have at most ${MAX_REPOS} repositories.`, values: r };
  const e = repoError(r, project.repos.map((x) => x.name));
  if (e) return { ok: false, error: e.charAt(0).toUpperCase() + e.slice(1), values: r };
  const repo: Repository = { id: newRepoId(project.id, r.name, now), ...r };
  patchProject(project.id, { repos: [...project.repos, repo] });
  return { ok: true, message: `Added ${r.name} to ${project.key}.` };
}

/** Remove a repository no task uses (any status), so no branch, commit or owned path loses its home. */
export function removeRepository(user: User, key: string, repoId: string): RepoResult {
  const project = listProjects().find((p) => p.key === key.toUpperCase());
  if (!project) return { ok: false, error: "This project no longer exists." };
  if (!canManageProject(user, project)) return { ok: false, error: "Only the project owner or a Team Lead can remove repositories." };
  const repo = project.repos.find((r) => r.id === repoId);
  if (!repo) return { ok: false, error: "That repository is already gone." };
  if (project.repos.length === 1) return { ok: false, error: "A project needs at least one repository." };
  const users = listTasks().filter((t) => t.projectId === project.id && t.repoIds.includes(repo.id));
  if (users.length) return { ok: false, error: `${users.map((t) => t.code).join(", ")} ${users.length === 1 ? "uses" : "use"} ${repo.name}. Move ${users.length === 1 ? "it" : "them"} to another repository first.` };
  patchProject(project.id, { repos: project.repos.filter((r) => r.id !== repo.id) });
  return { ok: true, message: `Removed ${repo.name} from ${project.key}.` };
}

/** Active members, for the project owner and assignee pickers. */
export const listMemberChoices = memberChoices;

/** Set or clear a project's owner (Team Leads). */
export function setProjectOwner(user: User, key: string, ownerId: string): { ok: true; message: string } | { ok: false; error: string } {
  if (user.role !== "TEAM_LEAD") return { ok: false, error: "Only a Team Lead can change a project's owner." };
  const project = listProjects().find((p) => p.key === key.toUpperCase());
  if (!project) return { ok: false, error: "This project no longer exists." };
  if (!ownerId) {
    if (!project.ownerId) return { ok: false, error: "The project has no owner yet." };
    patchProject(project.id, { ownerId: null });
    return { ok: true, message: `${project.key} has no owner now.` };
  }
  const person = getUser(ownerId);
  if (!person || !person.isActive) return { ok: false, error: "Choose an active team member." };
  if (project.ownerId === person.id) return { ok: false, error: `${person.name} already owns ${project.key}.` };
  patchProject(project.id, { ownerId: person.id });
  return { ok: true, message: `${person.name} now owns ${project.key}.` };
}
