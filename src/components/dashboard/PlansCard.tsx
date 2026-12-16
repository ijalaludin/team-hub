import Link from "next/link";
import { ClipboardCheck, Plus } from "lucide-react";
import { Card } from "@/components/ui/Card";
import type { DashboardData } from "@/server/services/dashboard";

// Plan approval states, each with a label so colour is never the only cue.
const APPROVAL = [
  { key: "APPROVED", label: "Approved", bar: "featured-forest", dot: "bg-ok" },
  { key: "SUBMITTED", label: "Awaiting review", bar: "bg-warn", dot: "bg-warn" },
  { key: "CHANGES_REQUESTED", label: "Changes requested", bar: "bg-danger", dot: "bg-danger" },
  { key: "DRAFT", label: "Draft", bar: "bg-surface-3", dot: "bg-surface-3" },
] as const;

export function PlansCard({ data }: { data: DashboardData }) {
  const { done, total } = data.steps;
  const stepPercent = total ? Math.round((done / total) * 100) : 0;
  const plans = data.plansByStatus;
  const planTotal = APPROVAL.reduce((n, a) => n + plans[a.key], 0);

  return (
    <Card className="flex flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Plans & projects</h2>
        <div className="flex gap-2">
          <Link
            href="/plans"
            className="flex h-10 items-center gap-2 rounded-full bg-surface-2 px-4 text-sm font-medium hover:bg-surface-3"
          >
            <ClipboardCheck className="size-4" strokeWidth={1.75} />
            Review{plans.SUBMITTED ? ` (${plans.SUBMITTED})` : ""}
          </Link>
          <Link
            href="/tasks/new"
            className="flex h-10 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-lime-ink hover:bg-lime-strong"
          >
            <Plus className="size-4" strokeWidth={2} />
            New task
          </Link>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-5">
          <div>
            <p className="text-sm text-ink-2">Plan steps completed</p>
            <p className="mt-2 text-[32px] font-semibold leading-none tracking-tight">
              <span data-count={done} className="tabular-nums">{done}</span>
              <span className="text-muted"> / {total}</span>
              <span className="ml-2 align-middle text-sm font-medium text-muted">{stepPercent}%</span>
            </p>
          </div>

          <div>
            <p className="text-sm text-ink-2">Plan approval</p>
            <div data-grow className="mt-2.5 flex h-2.5 gap-[3px] overflow-hidden rounded-full" aria-hidden="true">
              {APPROVAL.filter((a) => plans[a.key] > 0).map((a) => (
                <span key={a.key} className={`h-full ${a.bar}`} style={{ flexGrow: plans[a.key] }} />
              ))}
            </div>
            <ul data-stagger className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-ink-2">
              {APPROVAL.map((a) => (
                <li key={a.key} className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${a.dot}`} aria-hidden="true" />
                  {a.label}
                  <span className="ml-auto font-semibold text-ink">{plans[a.key]}</span>
                </li>
              ))}
            </ul>
            <p className="sr-only">
              {plans.APPROVED} of {planTotal} plans approved
            </p>
          </div>
        </div>

        <div>
          <p className="text-sm text-ink-2">Projects</p>
          {data.projects.length === 0 && <p className="mt-2.5 text-sm text-muted">No projects yet.</p>}
          <ul data-stagger className="mt-2.5 flex flex-col gap-2">
            {data.projects.map((p) => (
              <li key={p.key}>
                <Link href={`/projects/${p.key}`} className="block rounded-2xl bg-surface-2 p-3 hover:bg-surface-3">
                  <span className="flex items-center gap-2 text-sm">
                    <span className="rounded-md bg-inverse px-1.5 py-0.5 text-[11px] font-semibold text-inverse-ink">{p.key}</span>
                    <span className="truncate font-medium">{p.name}</span>
                    <span className="ml-auto whitespace-nowrap text-xs text-muted">
                      {p.done}/{p.total} done
                    </span>
                  </span>
                  <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full track-striped">
                    <span data-grow className="block h-full rounded-full bg-[var(--forest-1)]" style={{ width: `${p.percent}%` }} />
                  </span>
                  <span className={`mt-1.5 block text-xs ${p.active ? "text-ok" : "text-muted"}`}>
                    {p.active ? `${p.active} active` : "Nothing active"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}
