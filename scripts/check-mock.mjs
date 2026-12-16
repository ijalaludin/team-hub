// Validates mock/*.json against the blueprint data model: enum values, required fields,
// unique keys and cross-file references. Run: node scripts/check-mock.mjs
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const mockDir = join(dirname(fileURLToPath(import.meta.url)), "..", "mock");
const load = (name) => JSON.parse(readFileSync(join(mockDir, `${name}.json`), "utf8"));

const users = load("users");
const projects = load("projects");
const tasks = load("tasks");
const plans = load("plans");
const progress = load("progress");
const tokens = load("tokens");
const commits = load("commits");
const cards = load("cards");

// Older data has one repository on the project (repoUrl, defaultBranch) and plain owned paths. Upgrade it the
// same way src/server/data/mock.ts does, then check the current shape: repos[], task repoIds, "repo:path".
const REPO_NAME = /^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$/;
const repoNameFromUrl = (url) => {
  const n = (url.replace(/\/+$/, "").replace(/\.git$/, "").split("/").pop() ?? "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
  return REPO_NAME.test(n) ? n : "app";
};
for (const p of projects) {
  if (!p.repos && p.repoUrl) p.repos = [{ id: `${p.id}_repo`, name: repoNameFromUrl(p.repoUrl), url: p.repoUrl, defaultBranch: p.defaultBranch || "main" }];
}
for (const t of tasks) {
  const first = projects.find((p) => p.id === t.projectId)?.repos?.[0];
  if (!t.repoIds && first) {
    t.repoIds = [first.id];
    t.scope = (t.scope ?? []).map((s) => (s.startsWith(`${first.name}:`) ? s : `${first.name}:${s}`));
  }
}

const ENUMS = {
  role: ["TEAM_LEAD", "DEVELOPER"],
  type: ["FEATURE", "ENHANCEMENT", "BUG", "CHORE"],
  status: ["BACKLOG", "PLANNED", "IN_PROGRESS", "BLOCKED", "IN_REVIEW", "DONE"],
  priority: ["LOW", "MEDIUM", "HIGH", "URGENT"],
  planStatus: ["DRAFT", "SUBMITTED", "APPROVED", "CHANGES_REQUESTED"],
  source: ["WEB", "API"],
  rarity: ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"],
};

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);

function unique(list, field, file) {
  const seen = new Set();
  for (const item of list) {
    if (seen.has(item[field])) fail(file, `duplicate ${field} "${item[field]}"`);
    seen.add(item[field]);
  }
}
function required(item, fields, where) {
  for (const f of fields) if (item[f] === undefined || item[f] === "") fail(where, `missing ${f}`);
}
function oneOf(value, allowed, where, field) {
  if (!allowed.includes(value)) fail(where, `${field} "${value}" not in [${allowed.join(", ")}]`);
}

const userById = new Map(users.map((u) => [u.id, u]));
const projectById = new Map(projects.map((p) => [p.id, p]));
const taskById = new Map(tasks.map((t) => [t.id, t]));
const taskByCode = new Map(tasks.map((t) => [t.code, t]));
const isLead = (id) => userById.get(id)?.role === "TEAM_LEAD";

unique(users, "id", "users"); unique(users, "email", "users");
unique(projects, "id", "projects"); unique(projects, "key", "projects");
unique(tasks, "id", "tasks"); unique(tasks, "code", "tasks");
unique(plans, "id", "plans"); unique(plans, "taskId", "plans");
unique(progress, "id", "progress");
unique(tokens, "id", "tokens"); unique(tokens, "prefix", "tokens");
unique(commits, "id", "commits"); unique(commits, "sha", "commits");

for (const u of users) {
  const w = `users/${u.id}`;
  required(u, ["id", "email", "name", "role", "passwordHash", "isActive", "createdAt"], w);
  if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(u.passwordHash ?? "")) fail(w, "passwordHash must be a bcrypt hash");
  oneOf(u.role, ENUMS.role, w, "role");
}

for (const p of projects) {
  const w = `projects/${p.id}`;
  required(p, ["id", "key", "name", "repos", "createdById", "createdAt"], w);
  if (!Array.isArray(p.repos) || !p.repos.length) fail(w, "needs at least one repository");
  else {
    unique(p.repos, "id", w);
    unique(p.repos, "name", w);
    for (const r of p.repos) {
      required(r, ["id", "name", "url", "defaultBranch"], `${w}/repos/${r.id}`);
      if (!REPO_NAME.test(r.name ?? "")) fail(`${w}/repos/${r.id}`, `name "${r.name}" must be lowercase letters, digits and dashes`);
      if (!/^https?:\/\/[^/]+\.[^/]+/.test(r.url ?? "")) fail(`${w}/repos/${r.id}`, "url must be a web address");
    }
  }
  if (!isLead(p.createdById)) fail(w, "createdById must be a TEAM_LEAD");
  // Optional owner: an active user.
  if (p.ownerId != null && !userById.get(p.ownerId)?.isActive) fail(w, `ownerId ${p.ownerId} must be an active user`);
}

for (const t of tasks) {
  const w = `tasks/${t.code}`;
  required(t, ["id", "projectId", "number", "code", "title", "type", "status", "priority", "createdById"], w);
  oneOf(t.type, ENUMS.type, w, "type");
  oneOf(t.status, ENUMS.status, w, "status");
  oneOf(t.priority, ENUMS.priority, w, "priority");
  const project = projectById.get(t.projectId);
  if (!project) fail(w, `unknown projectId ${t.projectId}`);
  else if (t.code !== `${project.key}-${t.number}`) fail(w, `code should be ${project.key}-${t.number}`);
  if (!userById.has(t.createdById)) fail(w, `unknown createdById ${t.createdById}`);
  // Optional helpers: known users, no duplicates, never the assignee, and only on an assigned task.
  const helpers = t.helperIds ?? [];
  if (new Set(helpers).size !== helpers.length) fail(w, "helperIds has duplicates");
  for (const h of helpers) if (!userById.has(h)) fail(w, `unknown helper ${h}`);
  if (t.assigneeId && helpers.includes(t.assigneeId)) fail(w, "the assignee can't also be a helper");
  if (!t.assigneeId && helpers.length) fail(w, "an unassigned task can't have helpers");
  if (helpers.length > 5) fail(w, "at most 5 helpers");
  if (t.assigneeId !== null) {
    const a = userById.get(t.assigneeId);
    if (!a) fail(w, `unknown assigneeId ${t.assigneeId}`);
    else if (!a.isActive) fail(w, "assignee is inactive");
  } else if (!["BACKLOG"].includes(t.status)) fail(w, `unassigned task cannot be ${t.status}`);
  if (!Array.isArray(t.scope)) fail(w, "scope must be an array");
  // Repositories: at least one, all from the task's project; owned paths name one of them.
  const taskRepos = (project?.repos ?? []).filter((r) => (t.repoIds ?? []).includes(r.id));
  if (!Array.isArray(t.repoIds) || !t.repoIds.length) fail(w, "needs at least one repository (repoIds)");
  else if (taskRepos.length !== t.repoIds.length) fail(w, "repoIds must be repositories of the task's project");
  for (const s of t.scope ?? []) {
    const m = /^([a-z0-9-]+):(.+)$/.exec(s);
    if (!m) fail(w, `owned path "${s}" must be written repo:path`);
    else if (!taskRepos.some((r) => r.name === m[1])) fail(w, `owned path "${s}" names a repository the task doesn't change`);
  }
  // working branch: named after the task so commits and branches can be traced back to it
  if (t.branch !== null) {
    if (!/^[A-Za-z0-9._/-]+$/.test(t.branch ?? "")) fail(w, `invalid branch name "${t.branch}"`);
    else if (!t.branch.includes(t.code) && !(t.ticket && t.branch.includes(t.ticket))) fail(w, `branch "${t.branch}" must contain ${t.ticket ?? t.code}`);
    else if (taskRepos.some((r) => r.defaultBranch === t.branch)) fail(w, "branch must not be a repository's default branch");
  } else if (["IN_PROGRESS", "BLOCKED", "IN_REVIEW", "DONE"].includes(t.status)) fail(w, `${t.status} task needs a branch`);
  // monday.com ticket number (optional): PREFIX-digits, one task each.
  if (t.ticket != null && !/^[A-Z][A-Z0-9]{0,9}-\d{1,15}$/.test(t.ticket)) fail(w, `ticket "${t.ticket}" must look like AT-123456`);
  if (t.ticket != null && tasks.some((x) => x !== t && x.ticket === t.ticket)) fail(w, `ticket ${t.ticket} is on another task too`);
  if (t.mondayUrl !== null && !/^https:\/\/[a-z0-9-]+\.monday\.com\/boards\/\d+\/pulses\/\d+$/.test(t.mondayUrl ?? ""))
    fail(w, `mondayUrl "${t.mondayUrl}" is not a monday.com item link`);
  for (const dep of t.dependsOn ?? []) {
    if (dep === t.code) fail(w, "depends on itself");
    else if (!taskByCode.has(dep)) fail(w, `unknown dependency ${dep}`);
  }
}

// dependency cycles
function visit(code, stack = []) {
  if (stack.includes(code)) return fail(`tasks/${code}`, `dependency cycle ${[...stack, code].join(" -> ")}`);
  for (const dep of taskByCode.get(code)?.dependsOn ?? []) visit(dep, [...stack, code]);
}
for (const t of tasks) visit(t.code);

// two active tasks owning the same exact path (informational; v1 has no automatic conflict check)
const activeOwner = new Map();
for (const t of tasks.filter((t) => !["DONE", "BACKLOG"].includes(t.status))) {
  for (const path of t.scope) {
    if (activeOwner.has(path)) fail(`tasks/${t.code}`, `scope "${path}" also owned by ${activeOwner.get(path)}`);
    activeOwner.set(path, t.code);
  }
}

for (const p of plans) {
  const w = `plans/${p.id}`;
  required(p, ["id", "taskId", "overview", "status", "version"], w);
  oneOf(p.status, ENUMS.planStatus, w, "status");
  if (!taskById.has(p.taskId)) fail(w, `unknown taskId ${p.taskId}`);
  if (p.status === "APPROVED") {
    if (!isLead(p.approvedById)) fail(w, "approved plan needs approvedById of a TEAM_LEAD");
    if (!p.approvedAt) fail(w, "approved plan needs approvedAt");
  } else if (p.approvedById || p.approvedAt) fail(w, `${p.status} plan must not have approval fields`);
  if (p.status === "CHANGES_REQUESTED" && !p.reviewNote) fail(w, "CHANGES_REQUESTED needs a reviewNote");
  const orders = p.steps.map((s) => s.order);
  if (orders.some((o, i) => o !== i + 1)) fail(w, "step order must be 1..n");
  unique(p.steps, "id", w);
  const task = taskById.get(p.taskId);
  if (task?.status === "DONE" && p.steps.some((s) => !s.isDone)) fail(w, "task is DONE but plan has open steps");
  // Plan files follow the standard layout in src/lib/planFormat.ts (optional: older plans have none).
  const files = p.files ?? [];
  const PLAN_PATH = /^docs\/plan\/\d{2}-[a-z0-9]+(-[a-z0-9]+)*\.md$/;
  for (const f of files) {
    const MOCKUP = /^docs\/mockup\/[a-z0-9]+(-[a-z0-9]+)*\.html$/;
    const HANDOVER = /^docs\/handover\/(01-handover-card|02-application-flow|03-data-model|04-runbook)\.html$/;
    if (f.path !== "docs/info-graphic/plan.html" && !PLAN_PATH.test(f.path) && !MOCKUP.test(f.path) && !HANDOVER.test(f.path)) fail(w, `plan file ${f.path} is not in the standard layout`);
    if (typeof f.content !== "string" || !f.content.trim()) fail(w, `plan file ${f.path} is empty`);
  }
  unique(files, "path", w);
  if (files.length) {
    for (const need of ["docs/plan/01-overview.md", "docs/plan/02-steps.md"]) {
      if (!files.some((f) => f.path === need)) fail(w, `plan files need ${need}`);
    }
  }
}

for (const g of progress) {
  const w = `progress/${g.id}`;
  required(g, ["id", "taskId", "authorId", "source", "statusAfter", "percent", "completedWork", "pendingWork", "createdAt"], w);
  oneOf(g.source, ENUMS.source, w, "source");
  oneOf(g.statusAfter, ENUMS.status, w, "statusAfter");
  if (g.percent < 0 || g.percent > 100) fail(w, "percent must be 0-100");
  const task = taskById.get(g.taskId);
  if (!task) fail(w, `unknown taskId ${g.taskId}`);
  else if (g.authorId !== task.assigneeId && !isLead(g.authorId)) fail(w, "author must be the assignee or a TEAM_LEAD");
  if (g.statusAfter === "BLOCKED" && !g.blockers) fail(w, "BLOCKED update needs blockers");
}
// latest progress update should match the task's current status
for (const t of tasks) {
  const latest = progress.filter((g) => g.taskId === t.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1);
  if (latest && latest.statusAfter !== t.status) fail(`tasks/${t.code}`, `status ${t.status} but latest progress says ${latest.statusAfter}`);
}

for (const c of commits) {
  const w = `commits/${c.id}`;
  required(c, ["id", "taskId", "sha", "branch", "message", "authorId", "committedAt"], w);
  if (!/^[0-9a-f]{40}$/.test(c.sha)) fail(w, "sha must be 40 hex chars");
  const task = taskById.get(c.taskId);
  if (!task) fail(w, `unknown taskId ${c.taskId}`);
  else {
    if (!c.message.includes(task.code) && !(task.ticket && c.message.includes(task.ticket))) fail(w, `message must mention ${task.ticket ?? task.code}`);
    if (c.branch !== task.branch) fail(w, `branch "${c.branch}" is not the task's branch "${task.branch}"`);
    if (c.committedAt < task.createdAt) fail(w, "committed before the task was created");
    if (c.repoId != null && !(task.repoIds ?? []).includes(c.repoId)) fail(w, `repoId ${c.repoId} is not one of the task's repositories`);
  }
  if (!userById.has(c.authorId)) fail(w, `unknown authorId ${c.authorId}`);
  for (const f of ["additions", "deletions", "filesChanged"]) if (!Number.isInteger(c[f]) || c[f] < 0) fail(w, `${f} must be a whole number >= 0`);
}

for (const k of tokens) {
  const w = `tokens/${k.id}`;
  required(k, ["id", "userId", "name", "prefix", "tokenHash", "createdAt"], w);
  if (!userById.has(k.userId)) fail(w, `unknown userId ${k.userId}`);
  if (!k.prefix.startsWith("th_")) fail(w, "prefix must start with th_");
  if (!/^[0-9a-f]{64}$/.test(k.tokenHash)) fail(w, "tokenHash must be sha256 hex");
  if (k.revokedAt && k.revokedAt < k.createdAt) fail(w, "revoked before it was created");
  if (k.lastUsedAt && k.revokedAt && k.lastUsedAt > k.revokedAt) fail(w, "used after it was revoked");
}

unique(cards, "id", "cards");
unique(cards, "slug", "cards");
for (const c of cards) {
  const w = `cards/${c.id}`;
  required(c, ["id", "slug", "name", "title", "series", "rarity", "flavor"], w);
  oneOf(c.rarity, ENUMS.rarity, w, "rarity");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.slug)) fail(w, `slug "${c.slug}" must be lowercase words joined by -`);
  if (c.imagePath !== null) {
    if (!/^\/cards\/[a-z0-9-]+\.(png|webp|gif|jpg)$/.test(c.imagePath)) fail(w, `imagePath "${c.imagePath}" must be /cards/<file>`);
    else if (!existsSync(join(mockDir, "..", "public", c.imagePath))) fail(w, `imagePath ${c.imagePath} has no file in public/`);
  }
  if (c.userId !== null && !userById.has(c.userId)) fail(w, `unknown userId ${c.userId}`);
}
for (const r of ENUMS.rarity) if (!cards.some((c) => c.rarity === r)) fail("cards", `no ${r} card: every rarity needs at least one`);

const counts = `${users.length} users, ${projects.length} projects, ${tasks.length} tasks, ${plans.length} plans, ${progress.length} progress updates, ${tokens.length} tokens, ${commits.length} commits, ${cards.length} cards`;
if (errors.length) {
  console.error(`Mock data has ${errors.length} problem(s):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`Mock data OK: ${counts}`);
