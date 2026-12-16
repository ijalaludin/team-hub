// Small task metadata chips shared by the project board and list. Each carries text, never colour alone.
import { ArrowDown, ArrowUp, Bug, ChevronsUp, Equal, Sparkles, Wrench, Zap, type LucideIcon } from "lucide-react";
import type { Priority, TaskType } from "@/lib/types";
import type { Due } from "@/server/services/projects";

export const PRIORITY: Record<Priority, { label: string; icon: LucideIcon; tone: string }> = {
  URGENT: { label: "Urgent", icon: ChevronsUp, tone: "bg-danger-soft text-danger" },
  HIGH: { label: "High", icon: ArrowUp, tone: "bg-warn-soft text-warn" },
  MEDIUM: { label: "Medium", icon: Equal, tone: "bg-surface-3 text-ink-2" },
  LOW: { label: "Low", icon: ArrowDown, tone: "bg-surface-2 text-muted" },
};

export const TYPE: Record<TaskType, { label: string; icon: LucideIcon }> = {
  FEATURE: { label: "Feature", icon: Sparkles },
  ENHANCEMENT: { label: "Enhancement", icon: Zap },
  BUG: { label: "Bug", icon: Bug },
  CHORE: { label: "Chore", icon: Wrench },
};

export function PriorityChip({ priority }: { priority: Priority }) {
  const p = PRIORITY[priority];
  const Icon = p.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${p.tone}`}>
      <Icon className="size-3.5" strokeWidth={2} aria-hidden="true" />
      {p.label}
    </span>
  );
}

export function TypeLabel({ type }: { type: TaskType }) {
  const t = TYPE[type];
  const Icon = t.icon;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink-2">
      <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
      {t.label}
    </span>
  );
}

export function DueLabel({ due }: { due: Due }) {
  const tone = due.tone === "overdue" ? "text-danger font-medium" : due.tone === "soon" ? "text-warn font-medium" : "text-muted";
  return (
    <span className={`whitespace-nowrap text-xs ${tone}`} title={due.note}>
      {due.tone === "later" ? due.label : due.note}
    </span>
  );
}
