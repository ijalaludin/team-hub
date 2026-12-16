import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import type { DashboardData } from "@/server/services/dashboard";

// Horizontal stacked bars: done steps (hatched lime) then open steps (ink), one row per developer.
export function WorkloadChart({ data }: { data: DashboardData }) {
  const rows = data.workload;
  const max = Math.max(1, ...rows.map((r) => r.done + r.open));

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Workload</h2>
        <ul className="flex items-center gap-3 text-xs text-ink-2" aria-label="Legend">
          <li className="flex items-center gap-1.5">
            <span className="hatch-lime size-2.5 rounded-[3px]" aria-hidden="true" /> Done
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-[var(--chart-open)]" aria-hidden="true" /> Open
          </li>
        </ul>
      </div>
      <p className="mt-0.5 text-sm text-muted">Plan steps per developer</p>

      <ul data-stagger className="mt-4 flex flex-col gap-3.5" aria-hidden="true">
        {rows.map((r) => {
          const total = r.done + r.open;
          return (
            <li key={r.userId} className="group relative grid grid-cols-[minmax(0,92px)_1fr_auto] items-center gap-3">
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <Avatar name={r.name} />
                <span className="truncate">{r.firstName}</span>
              </span>
              <span data-grow className="flex h-3.5 gap-[2px]" style={{ width: `${(total / max) * 100}%` }}>
                {r.done > 0 && <span className="hatch-lime h-full rounded-l-[4px]" style={{ flexGrow: r.done }} />}
                {r.open > 0 && (
                  <span
                    className={`h-full bg-[var(--chart-open)] ${r.done > 0 ? "" : "rounded-l-[4px]"} rounded-r-[4px]`}
                    style={{ flexGrow: r.open }}
                  />
                )}
              </span>
              <span className="text-xs font-medium tabular-nums text-ink-2">
                {r.done}/{total}
              </span>
              <span className="pointer-events-none absolute -top-9 left-24 z-10 hidden whitespace-nowrap rounded-xl bg-inverse px-3 py-1.5 text-xs text-inverse-ink shadow-lg group-hover:block">
                {r.name}: {r.done} done · {r.open} open
              </span>
            </li>
          );
        })}
      </ul>

      <table className="sr-only">
        <caption>Plan steps per developer</caption>
        <thead>
          <tr><th>Developer</th><th>Done</th><th>Open</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.userId}><td>{r.name}</td><td>{r.done}</td><td>{r.open}</td></tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
