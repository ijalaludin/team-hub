// One progress report in a timeline: on a task's page, and (with `task` set) in the cross-task Progress feed.
// Renders an <li>; put it in an <ol>.
import Link from "next/link";
import { Bot, Globe } from "lucide-react";
import { StatusLabel } from "@/components/ui/StatusLabel";
import type { ProgressEntry } from "@/server/services/projects";

export function ProgressItem({
  entry: g,
  last,
  task,
}: {
  entry: ProgressEntry;
  last: boolean;
  /** Shows which task the report is about (cross-task feeds). */
  task?: { code: string; title: string };
}) {
  const extras = [
    ["Files", g.filesModified],
    ["Database", g.dbChanges],
    ["API", g.apiChanges],
    ["Tests", g.testResults],
  ].filter((x): x is [string, string] => !!x[1]);
  const sourceLabel = g.source === "API" ? "Posted by an AI tool via the API" : "Posted from the web";

  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && <span className="absolute bottom-0 left-[15px] top-9 w-px bg-line" aria-hidden="true" />}
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2" title={sourceLabel}>
        {g.source === "API" ? (
          <Bot className="size-4 text-[var(--forest-1)]" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Globe className="size-4 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span className="sr-only">{sourceLabel}</span>
      </span>
      <div className="min-w-0 flex-1">
        {task && (
          <Link href={`/tasks/${task.code}`} className="mb-1 flex min-w-0 items-baseline gap-2 hover:underline">
            <span className="text-sm font-semibold">{task.code}</span>
            <span className="truncate text-[15px]">{task.title}</span>
          </Link>
        )}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-medium">{g.author}</span>
          <StatusLabel status={g.statusAfter} />
          <span className="text-xs text-muted">{g.when}</span>
          <span className="ml-auto text-xs font-semibold tabular-nums">{g.percent}%</span>
        </p>
        <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          <p className="rounded-2xl bg-surface-2 p-3">
            <span className="block text-xs text-muted">Completed</span>
            {g.completedWork}
          </p>
          <p className="rounded-2xl bg-surface-2 p-3">
            <span className="block text-xs text-muted">Pending</span>
            {g.pendingWork}
          </p>
        </div>
        {g.blockers && (
          <p className="mt-2 rounded-2xl bg-danger-soft p-3 text-sm">
            <span className="block text-xs font-semibold text-danger">Blocker</span>
            {g.blockers}
          </p>
        )}
        {extras.length > 0 && (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            {extras.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="break-words text-ink-2">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </li>
  );
}
