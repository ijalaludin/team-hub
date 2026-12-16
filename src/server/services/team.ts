// Team views for the Team page (BLUEPRINT §3 roles, module: users). Read-only: inviting people, changing roles
// and deactivating are Team Lead actions that need sign-in and a writable store (/admin/users, Milestone 1).
import { getPlanForTask, listCards, listCommits, listProgress, listProjects, listTasks, listUsers } from "@/server/data/mock";
import { collectedByUser } from "@/server/services/rewards";
import type { Role, TaskStatus } from "@/lib/types";

const OPEN: TaskStatus[] = ["PLANNED", "IN_PROGRESS", "BLOCKED", "IN_REVIEW"];
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export interface MemberTask {
  code: string;
  title: string;
  status: TaskStatus;
  branch: string | null;
  /** The member owes something on the plan: none yet, a draft, or changes requested. */
  planNeeds: "write" | "finish" | "revise" | null;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  joinedLabel: string;
  tasks: MemberTask[]; // open tasks assigned to them, most urgent status first
  helping: { code: string; title: string; status: TaskStatus; assignee: string | null }[]; // open tasks they help on
  owns: string[]; // keys of projects they own
  counts: { open: number; blocked: number; inReview: number; done: number };
  lastReport: { label: string; code: string } | null;
  lastCommit: { label: string; code: string; message: string } | null;
  commitsLastWeek: number;
  stickers: number; // distinct sticker cards collected
}

export interface TeamOverview {
  members: Member[]; // active: Team Leads first, then by name
  inactive: Member[];
  stickerTotal: number;
  totals: { active: number; leads: number; developers: number; openAssigned: number; unassigned: number };
}

const STATUS_RANK: Record<TaskStatus, number> = { BLOCKED: 0, IN_PROGRESS: 1, IN_REVIEW: 2, PLANNED: 3, BACKLOG: 4, DONE: 5 };

export function getTeamOverview(now = new Date()): TeamOverview {
  const stickers = collectedByUser();
  const tasks = listTasks();
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const progress = [...listProgress()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const commits = [...listCommits()].sort((a, b) => b.committedAt.localeCompare(a.committedAt));
  const weekAgo = now.getTime() - 7 * 86_400_000;

  const all = listUsers().map<Member>((u) => {
    const mine = tasks.filter((t) => t.assigneeId === u.id);
    const open = mine.filter((t) => OPEN.includes(t.status)).sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]);
    const helping = tasks
      .filter((t) => t.helperIds.includes(u.id) && OPEN.includes(t.status))
      .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status])
      .map((t) => ({ code: t.code, title: t.title, status: t.status, assignee: listUsers().find((x) => x.id === t.assigneeId)?.name ?? null }));
    const report = progress.find((g) => g.authorId === u.id);
    const commit = commits.find((c) => c.authorId === u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      joinedLabel: dayFormat.format(new Date(u.createdAt)),
      tasks: open.map((t) => {
        const plan = getPlanForTask(t.id);
        return {
          code: t.code,
          title: t.title,
          status: t.status,
          branch: t.branch,
          planNeeds: !plan ? "write" : plan.status === "DRAFT" ? "finish" : plan.status === "CHANGES_REQUESTED" ? "revise" : null,
        };
      }),
      helping,
      owns: listProjects().filter((p) => p.ownerId === u.id).map((p) => p.key),
      counts: {
        open: open.length,
        blocked: open.filter((t) => t.status === "BLOCKED").length,
        inReview: open.filter((t) => t.status === "IN_REVIEW").length,
        done: mine.filter((t) => t.status === "DONE").length,
      },
      lastReport: report ? { label: dayFormat.format(new Date(report.createdAt)), code: taskById.get(report.taskId)?.code ?? "" } : null,
      lastCommit: commit
        ? { label: dayFormat.format(new Date(commit.committedAt)), code: taskById.get(commit.taskId)?.code ?? "", message: commit.message }
        : null,
      commitsLastWeek: commits.filter((c) => c.authorId === u.id && Date.parse(c.committedAt) >= weekAgo).length,
      stickers: stickers.get(u.id) ?? 0,
    };
  });

  const members = all
    .filter((m) => m.isActive)
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "TEAM_LEAD" ? -1 : 1));

  return {
    members,
    stickerTotal: listCards().length,
    inactive: all.filter((m) => !m.isActive),
    totals: {
      active: members.length,
      leads: members.filter((m) => m.role === "TEAM_LEAD").length,
      developers: members.filter((m) => m.role === "DEVELOPER").length,
      openAssigned: members.reduce((n, m) => n + m.counts.open, 0),
      unassigned: tasks.filter((t) => !t.assigneeId && t.status !== "DONE").length,
    },
  };
}
