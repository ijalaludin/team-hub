import Link from "next/link";
import { ArrowRight, ClipboardCheck, ClipboardList, Clock, PencilLine } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { PLAN_STATUS_LABEL, type PlanStatus } from "@/lib/types";
import { getSessionUser } from "@/server/auth/session";
import { getPlansOverview, PLAN_ORDER, type PlanSummary } from "@/server/services/plans";

export const dynamic = "force-dynamic";

const TONE: Record<PlanStatus, { pill: string; dot: string; note: string }> = {
  SUBMITTED: { pill: "bg-warn-soft text-warn", dot: "bg-warn", note: "bg-warn-soft" },
  CHANGES_REQUESTED: { pill: "bg-danger-soft text-danger", dot: "bg-danger", note: "bg-danger-soft" },
  DRAFT: { pill: "bg-surface-3 text-ink-2", dot: "bg-muted", note: "bg-surface-2" },
  APPROVED: { pill: "bg-ok-soft text-ok", dot: "bg-ok", note: "bg-surface-2" },
};

const GROUP_HINT: Record<PlanStatus, string> = {
  SUBMITTED: "Waiting for a Team Lead to approve or request changes",
  CHANGES_REQUESTED: "Back with the developer to revise and resubmit",
  DRAFT: "Being written; not submitted yet",
  APPROVED: "Agreed: work follows these steps",
};

function parseStatus(v: string | string[] | undefined): PlanStatus | null {
  const s = (Array.isArray(v) ? v[0] : v)?.toUpperCase();
  return PLAN_ORDER.find((x) => x === s) ?? null;
}

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ status?: string | string[] }> }) {
  const user = await getSessionUser();
  const isLead = user.role === "TEAM_LEAD";
  const { plans, counts, unplanned } = getPlansOverview();
  const selected = parseStatus((await searchParams).status);
  const groups = (selected ? [selected] : PLAN_ORDER)
    .map((status) => ({ status, items: plans.filter((p) => p.status === status) }))
    .filter((g) => selected || g.items.length > 0);

  const tabs: { key: PlanStatus | null; label: string; count: number }[] = [
    { key: null, label: "All", count: plans.length },
    ...PLAN_ORDER.map((s) => ({ key: s, label: PLAN_STATUS_LABEL[s], count: counts[s] })),
  ];

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Plans</h1>
        <p className="mt-1 text-[15px] text-ink-2 sm:text-base">
          {counts.SUBMITTED > 0
            ? isLead
              ? `${counts.SUBMITTED} ${counts.SUBMITTED === 1 ? "plan is" : "plans are"} waiting for your review.`
              : `${counts.SUBMITTED} ${counts.SUBMITTED === 1 ? "plan is" : "plans are"} waiting for Team Lead review.`
            : "Nothing is waiting for review."}{" "}
          Every task gets an approved plan before work starts.
        </p>
      </header>

      <nav data-reveal aria-label="Filter plans by status" className="no-scrollbar flex gap-1 overflow-x-auto rounded-full bg-surface p-1.5 sm:w-fit">
        {tabs.map((t) => {
          const current = t.key === selected;
          return (
            <Link
              key={t.label}
              href={t.key ? `/plans?status=${t.key.toLowerCase()}` : "/plans"}
              aria-current={current ? "page" : undefined}
              scroll={false}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm transition-colors ${
                current ? "bg-inverse font-medium text-inverse-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              {t.key && <span className={`size-2 rounded-full ${TONE[t.key].dot}`} aria-hidden="true" />}
              {t.label}
              <span className={`rounded-full px-1.5 text-xs ${current ? "bg-inverse-ink/15" : "bg-surface-2"}`}>{t.count}</span>
            </Link>
          );
        })}
      </nav>

      {unplanned.length > 0 && !selected && (
        <Card className="border border-dashed border-line">
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <ClipboardList className="size-5" strokeWidth={1.75} aria-hidden="true" />
            Assigned without a plan
          </h2>
          <ul className="mt-3 flex flex-col gap-1">
            {unplanned.map((u) => (
              <li key={u.code}>
                <Link href={`/tasks/${u.code}`} className="flex items-center gap-3 rounded-xl p-2 text-sm hover:bg-surface-2">
                  <span className="font-semibold">{u.code}</span>
                  <span className="min-w-0 flex-1 truncate">{u.title}</span>
                  <span className="text-xs text-muted">{u.assignee}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {groups.map((g) => (
        <section key={g.status} aria-labelledby={`group-${g.status}`} className="flex flex-col gap-4">
          <div data-reveal className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id={`group-${g.status}`} className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <span className={`size-2.5 rounded-full ${TONE[g.status].dot}`} aria-hidden="true" />
              {PLAN_STATUS_LABEL[g.status]}
              <span className="text-base font-normal text-muted">{g.items.length}</span>
            </h2>
            <p className="text-sm text-muted">{GROUP_HINT[g.status]}</p>
          </div>
          {g.items.length === 0 ? (
            <Card>
              <p className="text-[15px] text-muted">No plans here right now.</p>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {g.items.map((p) => (
                <PlanCard key={p.taskCode} plan={p} canReview={isLead} />
              ))}
            </div>
          )}
        </section>
      ))}
    </ScrollMotion>
  );
}

function PlanCard({ plan: p, canReview }: { plan: PlanSummary; canReview: boolean }) {
  const percent = p.stepsTotal ? Math.round((p.stepsDone / p.stepsTotal) * 100) : 0;
  const waiting = p.daysSinceUpdate === 0 ? "today" : `${p.daysSinceUpdate} ${p.daysSinceUpdate === 1 ? "day" : "days"}`;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-inverse px-1.5 py-0.5 text-xs font-semibold text-inverse-ink">{p.taskCode}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[p.status].pill}`}>
          {PLAN_STATUS_LABEL[p.status]}
        </span>
        <span className="text-xs text-muted">v{p.version}</span>
        <span className="ml-auto">
          <StatusLabel status={p.taskStatus} />
        </span>
      </div>

      <div>
        <h3 className="text-lg font-semibold leading-snug tracking-tight">
          <Link href={`/tasks/${p.taskCode}#plan`} className="hover:underline">
            {p.taskTitle}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-ink-2">{p.overview}</p>
      </div>

      <div>
        <div className="flex items-center justify-between text-xs text-ink-2">
          <span>{p.nextStep ? <>Next: <span className="text-ink">{p.nextStep}</span></> : "All steps done"}</span>
          <span className="shrink-0 tabular-nums">
            {p.stepsDone}/{p.stepsTotal} steps
          </span>
        </div>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full track-striped" aria-hidden="true">
          <span data-grow className="block h-full rounded-full bg-[var(--forest-1)]" style={{ width: `${percent}%` }} />
        </span>
      </div>

      {p.reviewNote && (
        <p className={`rounded-2xl p-3 text-sm ${TONE[p.status].note}`}>
          <span className="font-semibold">Team Lead note: </span>
          {p.reviewNote}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <span className="flex min-w-0 items-center gap-2 text-sm">
          {p.assignee ? (
            <>
              <Avatar name={p.assignee} />
              <span className="truncate">{p.assignee}</span>
            </>
          ) : (
            <span className="text-muted">Unassigned</span>
          )}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          {p.status === "APPROVED" ? (
            <>
              <ClipboardCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              Approved{p.approvedBy ? ` by ${p.approvedBy}` : ""} · {p.approvedLabel ?? p.updatedLabel}
            </>
          ) : p.status === "SUBMITTED" ? (
            <span className={p.daysSinceUpdate >= 2 ? "font-medium text-warn" : ""}>
              <Clock className="mr-1.5 inline size-3.5 align-[-2px]" strokeWidth={1.75} aria-hidden="true" />
              Waiting {waiting}
            </span>
          ) : (
            <>
              <PencilLine className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              Updated {p.updatedLabel}
            </>
          )}
        </span>
      </div>

      {p.status === "SUBMITTED" && canReview ? (
        <Link
          href={`/tasks/${p.taskCode}#plan`}
          className="flex h-11 items-center justify-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-medium text-inverse-ink"
        >
          Review plan
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
      ) : null}
    </Card>
  );
}
