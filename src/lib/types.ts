// Domain types matching docs/BLUEPRINT.md section 4.

export const ROLES = ["TEAM_LEAD", "DEVELOPER"] as const;
export const TASK_TYPES = ["FEATURE", "ENHANCEMENT", "BUG", "CHORE"] as const;
export const TASK_STATUSES = ["BACKLOG", "PLANNED", "IN_PROGRESS", "BLOCKED", "IN_REVIEW", "DONE"] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const PLAN_STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "CHANGES_REQUESTED"] as const;
export const SOURCES = ["WEB", "API"] as const;
export const RARITIES = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"] as const;
export const CHEST_TIERS = ["WOODEN", "SILVER", "GOLD"] as const;

export type Role = (typeof ROLES)[number];
export type TaskType = (typeof TASK_TYPES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type PlanStatus = (typeof PLAN_STATUSES)[number];
export type Source = (typeof SOURCES)[number];
export type Rarity = (typeof RARITIES)[number];
export type ChestTier = (typeof CHEST_TIERS)[number];

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string; // bcrypt; never leaves src/server
  isActive: boolean;
  createdAt: string;
}

/** One application/repository of a project. A project has one or more. */
export interface Repository {
  id: string;
  name: string; // short, unique in the project ("web", "api"); owned paths start with it: "api:src/**"
  url: string; // web address, GitHub-style (…/tree, …/compare, …/commit)
  defaultBranch: string; // task branches start from it
}

export interface Project {
  id: string;
  key: string;
  name: string;
  description: string;
  repos: Repository[];
  /** The developer responsible for the project; may assign its tasks and manage their helpers. Null until decided. */
  ownerId: string | null;
  createdById: string;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  number: number;
  code: string;
  title: string;
  description: string;
  type: TaskType;
  status: TaskStatus;
  priority: Priority;
  assigneeId: string | null; // the one person responsible
  /** Developers helping the assignee: they may post progress. Never includes the assignee. */
  helperIds: string[];
  createdById: string;
  dueDate: string | null;
  /** The repositories the task changes (at least one). The task's branch has the same name in each. */
  repoIds: string[];
  scope: string[]; // owned paths, "repo:path"
  dependsOn: string[];
  branch: string | null; // working branch, contains the task code
  mondayUrl: string | null; // the task's monday.com item
  ticket: string | null; // its ticket number, like AT-123456 (from monday.com); the branch is named after it
  createdAt: string;
  updatedAt: string;
}

/** Personal API token for AI tools. Only the sha256 hash is stored; the token is shown once on creation. */
export interface ApiToken {
  id: string;
  userId: string;
  name: string;
  prefix: string; // shown in the UI to tell tokens apart
  tokenHash: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

/** A commit recorded against a task (not synced from Git: BLUEPRINT §10). */
export interface TaskCommit {
  id: string;
  taskId: string;
  repoId: string | null; // null in older data: the task's first repository
  sha: string;
  branch: string;
  message: string;
  authorId: string;
  committedAt: string;
  additions: number;
  deletions: number;
  filesChanged: number;
}

export interface PlanStep {
  id: string;
  order: number;
  title: string;
  detail: string | null;
  isDone: boolean;
}

export interface Plan {
  id: string;
  taskId: string;
  overview: string;
  status: PlanStatus;
  reviewNote: string | null;
  approvedById: string | null;
  approvedAt: string | null;
  version: number;
  updatedAt: string;
  steps: PlanStep[];
  /** The plan's files in the standard layout (see src/lib/planFormat.ts); empty for plans written before it. */
  files: PlanFile[];
}

/** One file of a plan, e.g. docs/plan/01-overview.md, docs/info-graphic/plan.html or docs/mockup/login.html. */
export interface PlanFile {
  path: string;
  content: string;
}

export interface ProgressUpdate {
  id: string;
  taskId: string;
  authorId: string;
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
  createdAt: string;
}

/** A collectible coworker sticker card. Art is supplied separately: imagePath stays null until the file exists. */
export interface Card {
  id: string;
  slug: string; // art goes in public/cards/<slug>.png
  name: string;
  title: string; // short tagline under the name
  series: string;
  rarity: Rarity;
  imagePath: string | null;
  flavor: string;
  userId: string | null; // optional: a card that portrays a real team member
}

/** Earned once per task, by its assignee, when the task first reaches DONE. Cards are rolled when it is opened. */
export interface Chest {
  id: string;
  userId: string;
  taskId: string; // unique: one chest per task
  tier: ChestTier;
  priority: Priority; // the task's priority when it was awarded: sets the odds (Low and Medium are both Wooden)
  awardedAt: string;
  openedAt: string | null;
  cardIds: string[]; // empty until opened
}

export const RARITY_LABEL: Record<Rarity, string> = {
  COMMON: "Common",
  UNCOMMON: "Uncommon",
  RARE: "Rare",
  EPIC: "Epic",
  LEGENDARY: "Legendary",
};

export const CHEST_LABEL: Record<ChestTier, string> = { WOODEN: "Wooden chest", SILVER: "Silver chest", GOLD: "Gold chest" };

export const STATUS_LABEL: Record<TaskStatus, string> = {
  BACKLOG: "Backlog",
  PLANNED: "Planned",
  IN_PROGRESS: "In progress",
  BLOCKED: "Blocked",
  IN_REVIEW: "In review",
  DONE: "Done",
};

export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Awaiting review",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
};
