// Data access backed by mock/*.json, plus in-memory writes (new projects and tasks, status changes, progress
// reports, imported plans, project owners, assignees and helpers, user admin, chests) that last until the server
// restarts; the JSON files are never written. Kept on globalThis so dev-mode module reloads don't drop them.
// This is the only module that knows where data comes from; it is replaced by Prisma + SQL Server later.
import usersJson from "@mock/users.json";
import projectsJson from "@mock/projects.json";
import tasksJson from "@mock/tasks.json";
import plansJson from "@mock/plans.json";
import progressJson from "@mock/progress.json";
import commitsJson from "@mock/commits.json";
import tokensJson from "@mock/tokens.json";
import cardsJson from "@mock/cards.json";
import { repoNameFromUrl } from "@/lib/repos";
import type { ApiToken, Card, Chest, Plan, PlanFile, ProgressUpdate, Project, Task, TaskCommit, User } from "@/lib/types";

const users = usersJson as User[];

// Older data (the demo JSON, records made before a field existed) lacks newer fields: fill them in on read.
// One repository per project used to sit on the project itself (repoUrl, defaultBranch).
type LegacyProject = Omit<Project, "ownerId" | "repos"> & { ownerId?: string | null; repos?: Project["repos"]; repoUrl?: string; defaultBranch?: string };
function upgradeProject(p: LegacyProject): Project {
  if (p.repos && p.ownerId !== undefined) return p as Project;
  const { repoUrl, defaultBranch, ...rest } = p;
  const repos = p.repos ?? (repoUrl ? [{ id: `${p.id}_repo`, name: repoNameFromUrl(repoUrl), url: repoUrl, defaultBranch: defaultBranch || "main" }] : []);
  return { ...rest, repos, ownerId: p.ownerId ?? null };
}
type LegacyTask = Omit<Task, "helperIds" | "repoIds" | "ticket"> & { helperIds?: string[]; repoIds?: string[]; ticket?: string | null };
function upgradeTask(t: LegacyTask, project: Project | undefined): Task {
  if (t.helperIds && t.repoIds && t.ticket !== undefined) return t as Task;
  const first = project?.repos[0];
  return {
    ...t,
    helperIds: t.helperIds ?? [],
    ticket: t.ticket ?? null,
    repoIds: t.repoIds ?? (first ? [first.id] : []),
    // Paths were plain then; they belong to the one repository.
    scope: t.repoIds || !first ? t.scope : t.scope.map((s) => (s.startsWith(`${first.name}:`) ? s : `${first.name}:${s}`)),
  };
}

const projects = (projectsJson as unknown as LegacyProject[]).map(upgradeProject);
const tasks = (tasksJson as unknown as LegacyTask[]).map((t) => upgradeTask(t, projects.find((p) => p.id === t.projectId)));
// Plans written before the file layout have no `files` in JSON.
const plans = (plansJson as unknown as (Omit<Plan, "files"> & { files?: PlanFile[] })[]).map((p) => ({ ...p, files: p.files ?? [] }));
const progress = progressJson as ProgressUpdate[];
const commits = (commitsJson as unknown as (Omit<TaskCommit, "repoId"> & { repoId?: string | null })[]).map((c) => ({ ...c, repoId: c.repoId ?? null }));
const tokens = tokensJson as ApiToken[];
const cards = cardsJson as Card[];

const store = globalThis as unknown as {
  __teamhubCreatedTasks?: Task[];
  __teamhubUsers?: { created: User[]; patches: Map<string, Partial<Pick<User, "role" | "isActive">>> };
  __teamhubWork?: { projects: Project[]; taskPatches: Map<string, TaskPatch>; progress: ProgressUpdate[]; chests: Chest[]; plans?: Map<string, Plan>; projectPatches?: Map<string, ProjectPatch> };
};
type TaskPatch = Partial<Pick<Task, "status" | "branch" | "updatedAt" | "assigneeId" | "helperIds" | "repoIds" | "scope">>;
type ProjectPatch = Partial<Pick<Project, "ownerId" | "repos">>;
const work = (store.__teamhubWork ??= {
  projects: [] as Project[],
  taskPatches: new Map<string, TaskPatch>(),
  progress: [] as ProgressUpdate[],
  chests: [] as Chest[],
});
work.plans ??= new Map<string, Plan>(); // keyed by taskId; replaces the JSON plan for that task
const savedPlans = work.plans;
const createdTasks = (store.__teamhubCreatedTasks ??= []);
type UserPatch = Partial<Pick<User, "role" | "isActive">>;
const userStore = (store.__teamhubUsers ??= { created: [] as User[], patches: new Map<string, UserPatch>() });

export const listUsers = (): User[] =>
  [...users, ...userStore.created].map((u) => {
    const patch = userStore.patches.get(u.id);
    return patch ? { ...u, ...patch } : u;
  });
export function addUser(user: User) {
  userStore.created.push(user);
}
export function updateUser(id: string, patch: Partial<Pick<User, "role" | "isActive">>) {
  userStore.patches.set(id, { ...userStore.patches.get(id), ...patch });
}
work.projectPatches ??= new Map<string, ProjectPatch>();
const projectPatches = work.projectPatches;
export const listProjects = (): Project[] =>
  [...projects, ...work.projects].map((p) => {
    const patch = projectPatches.get(p.id);
    return upgradeProject((patch ? { ...p, ...patch } : p) as LegacyProject);
  });
export function patchProject(id: string, patch: ProjectPatch) {
  projectPatches.set(id, { ...projectPatches.get(id), ...patch });
}
export function addProject(project: Project) {
  work.projects.push(project);
}

export const listTasks = (): Task[] =>
  [...tasks, ...createdTasks].map((t) => {
    const patch = work.taskPatches.get(t.id);
    const merged = (patch ? { ...t, ...patch } : t) as LegacyTask;
    return merged.helperIds && merged.repoIds && merged.ticket !== undefined ? (merged as Task) : upgradeTask(merged, listProjects().find((p) => p.id === t.projectId));
  });
export function addTask(task: Task) {
  createdTasks.push(task);
}
export function patchTask(id: string, patch: TaskPatch) {
  work.taskPatches.set(id, { ...work.taskPatches.get(id), ...patch });
}
export const listPlans = (): Plan[] => {
  if (!savedPlans.size) return plans;
  const fromJson = plans.filter((p) => !savedPlans.has(p.taskId));
  return [...fromJson, ...savedPlans.values()];
};
/** Create or replace the plan of a task. */
export function savePlan(plan: Plan) {
  savedPlans.set(plan.taskId, plan);
}
export const listProgress = (): ProgressUpdate[] => (work.progress.length ? [...progress, ...work.progress] : progress);
export function addProgress(update: ProgressUpdate) {
  work.progress.push(update);
}

export const listCards = () => cards;
export const getCard = (id: string) => cards.find((c) => c.id === id);
export const listChests = (): Chest[] => work.chests;
export const getChest = (id: string) => work.chests.find((c) => c.id === id);
export function addChest(chest: Chest) {
  work.chests.push(chest);
}
export function updateChest(id: string, patch: Partial<Pick<Chest, "openedAt" | "cardIds">>) {
  const chest = getChest(id);
  if (chest) Object.assign(chest, patch);
}
export const listCommits = () => commits;

// Integration settings (Settings > monday.com). Secrets stay on the server; with Prisma this becomes an encrypted
// IntegrationSetting row. In memory for now, like every other write.
export interface MondaySetting {
  token: string; // "" when only the ticket prefix is saved
  ticketPrefix?: string;
  savedById: string;
  savedAt: string;
}
const settingsStore = (store as unknown as { __teamhubSettings?: { monday: MondaySetting | null } }).__teamhubSettings ??= { monday: null };
export const getMondaySetting = (): MondaySetting | null => settingsStore.monday;
export function setMondaySetting(value: MondaySetting | null) {
  settingsStore.monday = value;
}
/** Never expose tokenHash beyond the services layer. */
export const listTokensForUser = (userId: string) => tokens.filter((k) => k.userId === userId);

export const findUserByEmail = (email: string) => listUsers().find((u) => u.email.toLowerCase() === email.toLowerCase());
export const getUser = (id: string | null) => (id ? listUsers().find((u) => u.id === id) : undefined);
export const getProject = (id: string) => listProjects().find((p) => p.id === id);
export const getTask = (id: string) => listTasks().find((t) => t.id === id);
/** Newest first. */
export const listCommitsForTask = (taskId: string) =>
  commits.filter((c) => c.taskId === taskId).sort((a, b) => b.committedAt.localeCompare(a.committedAt));
export const getPlanForTask = (taskId: string) => savedPlans.get(taskId) ?? plans.find((p) => p.taskId === taskId);
