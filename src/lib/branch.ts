// Working-branch naming, shared by the server (task creation) and the propose form's live preview.
import type { TaskType } from "@/lib/types";

const PREFIX: Record<TaskType, string> = { FEATURE: "feature", ENHANCEMENT: "feature", BUG: "fix", CHORE: "chore" };

export function slugify(title: string, max = 40): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length <= max ? slug : slug.slice(0, max).replace(/-[^-]*$/, "") || slug.slice(0, max);
}

/** Older naming, for tasks without a ticket number (the demo data): feature/TH-7-export-board-as-csv. */
export function legacyBranchName(type: TaskType, code: string, title: string): string {
  const slug = slugify(title);
  return `${PREFIX[type]}/${code}${slug ? `-${slug}` : ""}`;
}

/**
 * A task's working branch: feature/<ticket number>, e.g. feature/AT-123456, whatever the task type. The ticket is
 * unique, so the branch is too. Tasks from before ticket numbers keep the older naming.
 */
export function taskBranch(t: { ticket: string | null; code: string; type: TaskType; title: string }): string {
  return t.ticket ? `feature/${t.ticket}` : legacyBranchName(t.type, t.code, t.title);
}

/** What a task's commit messages mention: its ticket number, else its code. */
export const branchRef = (t: { ticket: string | null; code: string }) => t.ticket ?? t.code;
