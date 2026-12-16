// Who may do what with projects and tasks (BLUEPRINT §3 roles). Every service checks through here so the rules
// stay in one place:
//
//   Team Lead       everything
//   Project owner   assign and reassign the project's tasks, manage their helpers, post progress, submit plans
//   Assignee        post progress, submit the plan, manage the task's helpers
//   Helper          post progress
import { getProject, listUsers } from "@/server/data/mock";
import type { Project, Task, User } from "@/lib/types";

export const isLead = (user: User) => user.role === "TEAM_LEAD";

/** Active members for a "pick a person" list, by name; two people with the same name get their email added. */
export function memberChoices(): { id: string; name: string }[] {
  const active = listUsers().filter((u) => u.isActive);
  const seen = new Map<string, number>();
  for (const u of active) seen.set(u.name, (seen.get(u.name) ?? 0) + 1);
  return active
    .map((u) => ({ id: u.id, name: (seen.get(u.name) ?? 0) > 1 ? `${u.name} (${u.email})` : u.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

type ProjectRef = Pick<Project, "ownerId"> | undefined;
type TaskRef = Pick<Task, "projectId" | "assigneeId" | "helperIds">;

/** Team Lead, or the project's owner: may assign the project's tasks and set priority and due dates. */
export function canManageProject(user: User, project: ProjectRef) {
  return isLead(user) || (!!project?.ownerId && project.ownerId === user.id);
}

const projectOf = (task: TaskRef) => getProject(task.projectId);
const isAssignee = (user: User, task: TaskRef) => !!task.assigneeId && task.assigneeId === user.id;
export const isHelper = (user: User, task: TaskRef) => task.helperIds.includes(user.id);

/** Post progress: the assignee, a helper, the project owner or a Team Lead. */
export function canReport(user: User, task: TaskRef) {
  return isAssignee(user, task) || isHelper(user, task) || canManageProject(user, projectOf(task));
}

/** Submit the plan: the assignee, the project owner or a Team Lead (helpers don't). */
export function canPlan(user: User, task: TaskRef) {
  return isAssignee(user, task) || canManageProject(user, projectOf(task));
}

/** Add or remove helpers: the assignee, the project owner or a Team Lead. */
export function canManageHelpers(user: User, task: TaskRef) {
  return isAssignee(user, task) || canManageProject(user, projectOf(task));
}

/** Assign or reassign: the project owner or a Team Lead. */
export function canAssign(user: User, task: TaskRef) {
  return canManageProject(user, projectOf(task));
}
