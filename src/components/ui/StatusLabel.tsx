import { STATUS_LABEL, type TaskStatus } from "@/lib/types";

// Status always shows a dot plus text, never colour alone.
export const STATUS_DOT: Record<TaskStatus, string> = {
  BACKLOG: "bg-muted",
  PLANNED: "bg-info",
  IN_PROGRESS: "bg-warn",
  BLOCKED: "bg-danger",
  IN_REVIEW: "bg-[#8b5cf6]",
  DONE: "bg-ok",
};

export function StatusLabel({ status }: { status: TaskStatus }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-[15px]">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${STATUS_DOT[status]}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Trend({ tone, children }: { tone: "up" | "down" | "flat"; children: React.ReactNode }) {
  const cls =
    tone === "up" ? "bg-ok-soft text-ok" : tone === "down" ? "bg-danger-soft text-danger" : "bg-surface-3 text-ink-2";
  return <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}
