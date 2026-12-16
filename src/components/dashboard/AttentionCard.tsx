import Link from "next/link";
import { ClipboardCheck, OctagonAlert, PencilLine } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import type { DashboardData } from "@/server/services/dashboard";

const KIND = {
  BLOCKED: { label: "Blocked", icon: OctagonAlert, tone: "bg-danger-soft text-danger" },
  PLAN_REVIEW: { label: "Plan to review", icon: ClipboardCheck, tone: "bg-ok-soft text-ok" },
  CHANGES_REQUESTED: { label: "Changes requested", icon: PencilLine, tone: "bg-warn-soft text-warn" },
} as const;

export function AttentionCard({ data }: { data: DashboardData }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Needs attention</h2>
        <span className="rounded-full bg-surface-2 px-3 py-1 text-sm">{data.attention.length}</span>
      </div>

      {data.attention.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nothing is blocked or waiting for review.</p>
      ) : (
        <ul data-stagger="right" className="mt-4 flex flex-col gap-2">
          {data.attention.map((a) => {
            const kind = KIND[a.kind];
            const Icon = kind.icon;
            return (
              <li key={a.code}>
                <Link href={`/tasks/${a.code}`} className="flex items-center gap-3 rounded-2xl p-2.5 hover:bg-surface-2">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${kind.tone}`}>
                    <Icon className="size-[18px]" strokeWidth={1.75} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-xs text-muted">
                      <span className="font-semibold text-ink">{a.code}</span>
                      {kind.label}
                    </span>
                    <span className="block truncate text-[15px]">{a.title}</span>
                    <span className="block truncate text-xs text-muted">{a.detail}</span>
                  </span>
                  <span title={a.assignee}>
                    <Avatar name={a.assignee} />
                    <span className="sr-only">Assignee {a.assignee}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
