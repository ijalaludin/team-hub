"use client";

// Tasks as a board (columns by status) or a list, with filters shared by both views. Used by a project's page
// and by the all-tasks page (which adds a project filter). The view and filters live in the URL (see
// filters.ts), written with history.replaceState so typing in the search box causes no server round trip.

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Columns3, Link2, List, Search, X } from "lucide-react";
import { NO_FILTERS, toTaskQuery, UNASSIGNED, type Filters, type View } from "@/components/tasks/filters";
import { DueLabel, PRIORITY, PriorityChip, TYPE, TypeLabel } from "@/components/tasks/TaskChips";
import { Avatar } from "@/components/ui/Avatar";
import { STATUS_DOT, StatusLabel } from "@/components/ui/StatusLabel";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { PLAN_STATUS_LABEL, PRIORITIES, STATUS_LABEL, TASK_STATUSES, TASK_TYPES } from "@/lib/types";
import type { TaskCardData } from "@/server/services/projects";

interface Props {
  tasks: TaskCardData[];
  assignees: string[];
  /** Shown as a project filter when given (the all-tasks page). */
  projects?: { key: string; name: string }[];
  defaultView: View;
  initialView: View;
  initialFilters: Filters;
}

export function TaskBrowser({ tasks, assignees, projects, defaultView, initialView, initialFilters }: Props) {
  const [view, setView] = useState<View>(initialView);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters((f) => ({ ...f, [key]: value }));

  const visible = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        (!q || [t.code, t.title, t.assignee ?? "", ...t.helpers].some((v) => v.toLowerCase().includes(q))) &&
        (!projects || filters.project === "ALL" || t.projectKey === filters.project) &&
        (filters.type === "ALL" || t.type === filters.type) &&
        (filters.priority === "ALL" || t.priority === filters.priority) &&
        (filters.assignee === "ALL" || (filters.assignee === UNASSIGNED ? !t.assignee : t.assignee === filters.assignee || t.helpers.includes(filters.assignee))) &&
        (view === "board" || filters.status === "ALL" || t.status === filters.status),
    );
  }, [tasks, projects, filters, view]);

  const active = (Object.keys(NO_FILTERS) as (keyof Filters)[]).filter(
    (k) => filters[k] !== NO_FILTERS[k] && (k !== "status" || view === "list") && (k !== "project" || !!projects),
  ).length;

  // Keep the URL in step so reloads and shared links show the same view and filters.
  useEffect(() => {
    const url = `${window.location.pathname}${toTaskQuery(view, defaultView, projects ? filters : { ...filters, project: "ALL" })}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url);
  }, [view, filters, defaultView, projects]);

  // Re-animate what is shown after a view or filter change; the first render is handled by ScrollMotion.
  const results = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  useGSAP(
    () => {
      if (firstRender.current) {
        firstRender.current = false;
        return;
      }
      const items = results.current?.querySelectorAll("[data-item]");
      if (!items?.length) return;
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: prefersReducedMotion() ? 0 : 10 },
        { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.025, ease: "power2.out", clearProps: "transform", overwrite: true },
      );
    },
    { dependencies: [view, visible.map((t) => t.code).join()], scope: results },
  );

  return (
    <section data-reveal aria-label="Tasks" className="flex flex-col gap-5 rounded-[28px] bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div role="radiogroup" aria-label="View" className="flex rounded-full bg-surface-2 p-1">
          {([
            ["board", "Board", Columns3],
            ["list", "List", List],
          ] as const).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                view === v ? "bg-inverse text-inverse-ink" : "text-ink-2 hover:text-ink"
              }`}
            >
              <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <label className="flex h-11 min-w-48 flex-1 items-center gap-2 rounded-full border border-line px-4 sm:max-w-64">
          <Search className="size-[18px] shrink-0 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
          <span className="sr-only">Search tasks</span>
          <input
            value={filters.query}
            onChange={(e) => set("query", e.target.value)}
            placeholder="Search tasks"
            className="w-full min-w-0 bg-transparent text-[15px] outline-none placeholder:text-ink-2"
          />
        </label>

        {projects && (
          <Select label="Project" value={filters.project} onChange={(v) => set("project", v)}>
            <option value="ALL">All projects</option>
            {projects.map((p) => <option key={p.key} value={p.key}>{p.key} · {p.name}</option>)}
          </Select>
        )}
        <Select label="Type" value={filters.type} onChange={(v) => set("type", v as Filters["type"])}>
          <option value="ALL">All types</option>
          {TASK_TYPES.map((t) => <option key={t} value={t}>{TYPE[t].label}</option>)}
        </Select>
        <Select label="Priority" value={filters.priority} onChange={(v) => set("priority", v as Filters["priority"])}>
          <option value="ALL">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY[p].label}</option>)}
        </Select>
        <Select label="Person" value={filters.assignee} onChange={(v) => set("assignee", v)}>
          <option value="ALL">Everyone</option>
          {assignees.map((a) => <option key={a} value={a}>{a}</option>)}
          <option value={UNASSIGNED}>Unassigned</option>
        </Select>
        {view === "list" && (
          <Select label="Status" value={filters.status} onChange={(v) => set("status", v as Filters["status"])}>
            <option value="ALL">All statuses</option>
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </Select>
        )}

        {active > 0 && (
          <button
            type="button"
            onClick={() => setFilters(NO_FILTERS)}
            className="flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
            Clear {active > 1 ? `${active} filters` : "filter"}
          </button>
        )}
        <p className="ml-auto text-sm text-muted" aria-live="polite">
          {visible.length} of {tasks.length} tasks
        </p>
      </div>

      <div ref={results}>
        {visible.length === 0 ? (
          <div className="rounded-[20px] bg-surface-2 px-5 py-12 text-center">
            {tasks.length === 0 ? (
              <>
                <p className="text-[15px] font-medium">No tasks yet</p>
                <p className="mt-1 text-sm text-ink-2">Tasks appear here once someone proposes one.</p>
              </>
            ) : (
              <>
                <p className="text-[15px] font-medium">No tasks match these filters</p>
                <button type="button" onClick={() => setFilters(NO_FILTERS)} className="mt-2 text-sm text-ink-2 underline hover:text-ink">
                  Clear filters
                </button>
              </>
            )}
          </div>
        ) : view === "board" ? (
          <Board tasks={visible} />
        ) : (
          <TaskList tasks={visible} />
        )}
      </div>
    </section>
  );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="relative flex h-11 items-center rounded-full border border-line pl-4 pr-9">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="appearance-none bg-transparent text-[15px] outline-none">
        {children}
      </select>
      <svg aria-hidden="true" viewBox="0 0 16 16" className="pointer-events-none absolute right-3.5 size-4 text-ink-2">
        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}

// ---------- Board ----------

function Board({ tasks }: { tasks: TaskCardData[] }) {
  return (
    <div className="no-scrollbar -mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
      <div className="grid min-w-[1200px] grid-cols-6 gap-3">
        {TASK_STATUSES.map((status) => {
          const column = tasks.filter((t) => t.status === status);
          return (
            <section key={status} aria-label={`${STATUS_LABEL[status]}, ${column.length} ${column.length === 1 ? "task" : "tasks"}`} className="flex flex-col gap-2 rounded-[20px] bg-surface-2 p-2.5">
              <h3 className="flex items-center gap-2 px-1.5 pb-1 pt-0.5 text-sm font-medium">
                <span className={`size-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
                {STATUS_LABEL[status]}
                <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs text-ink-2">{column.length}</span>
              </h3>
              {column.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-xs text-muted">No tasks</p>
              ) : (
                <ul data-stagger className="flex flex-col gap-2">
                  {column.map((t) => (
                    <li key={t.code} data-item>
                      <TaskCard task={t} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TaskCard({ task: t }: { task: TaskCardData }) {
  return (
    <article className="group relative flex flex-col gap-2.5 rounded-2xl bg-surface p-3 shadow-[0_1px_0_var(--line)] transition-shadow hover:shadow-[0_6px_18px_-8px_rgb(0_0_0_/_0.25)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink-2">{t.code}</span>
        <PriorityChip priority={t.priority} />
      </div>
      <h4 className="text-[15px] font-medium leading-snug">
        <Link href={`/tasks/${t.code}`} className="after:absolute after:inset-0 after:rounded-2xl group-hover:underline">
          {t.title}
        </Link>
      </h4>
      <TypeLabel type={t.type} />

      {t.plan && (
        <div>
          <div className="flex items-center justify-between text-xs text-ink-2">
            <span>{PLAN_STATUS_LABEL[t.plan.status]}</span>
            <span className="tabular-nums">
              {t.plan.done}/{t.plan.total} steps
            </span>
          </div>
          <span className="mt-1.5 block h-1 overflow-hidden rounded-full track-striped" aria-hidden="true">
            <span className="block h-full rounded-full bg-[var(--forest-1)]" style={{ width: `${t.plan.total ? (t.plan.done / t.plan.total) * 100 : 0}%` }} />
          </span>
        </div>
      )}

      {t.waitingOn.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-warn">
          <Link2 className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          Waits on {t.waitingOn.join(", ")}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
        {t.assignee ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-2">
            <Avatar name={t.assignee} />
            <span className="truncate">{t.assignee}</span>
            {t.helpers.length > 0 && (
              <span className="shrink-0 rounded-full bg-surface-2 px-1.5 py-0.5 font-medium" title={`Helpers: ${t.helpers.join(", ")}`}>
                +{t.helpers.length}
                <span className="sr-only"> {t.helpers.length === 1 ? "helper" : "helpers"}: {t.helpers.join(", ")}</span>
              </span>
            )}
          </span>
        ) : (
          <span className="text-xs text-muted">Unassigned</span>
        )}
        {t.due && <DueLabel due={t.due} />}
      </div>
    </article>
  );
}

// ---------- List ----------

function TaskList({ tasks }: { tasks: TaskCardData[] }) {
  return (
    <div className="overflow-x-auto rounded-[20px] border border-line">
      <table className="w-full min-w-[820px] text-left">
        <thead className="bg-surface-2 text-sm text-ink-2">
          <tr>
            <th className="px-5 py-3.5 font-normal">Task</th>
            <th className="px-3 py-3.5 font-normal">Title</th>
            <th className="px-3 py-3.5 font-normal">Status</th>
            <th className="px-3 py-3.5 font-normal">Priority</th>
            <th className="px-3 py-3.5 font-normal">Assignee</th>
            <th className="px-3 py-3.5 font-normal">Plan</th>
            <th className="px-3 py-3.5 font-normal">Due</th>
          </tr>
        </thead>
        <tbody data-stagger className="divide-y divide-line">
          {tasks.map((t) => (
            <tr key={t.code} data-item className="hover:bg-surface-2/60">
              <td className="whitespace-nowrap px-5 py-3.5">
                <Link href={`/tasks/${t.code}`} className="text-[15px] font-medium hover:underline">
                  {t.code}
                </Link>
              </td>
              <td className="max-w-[320px] px-3 py-3.5">
                <span className="block truncate text-[15px]">{t.title}</span>
                <span className="mt-0.5 flex items-center gap-3">
                  <TypeLabel type={t.type} />
                  {t.waitingOn.length > 0 && <span className="text-xs text-warn">Waits on {t.waitingOn.join(", ")}</span>}
                </span>
              </td>
              <td className="px-3 py-3.5"><StatusLabel status={t.status} /></td>
              <td className="px-3 py-3.5"><PriorityChip priority={t.priority} /></td>
              <td className="whitespace-nowrap px-3 py-3.5">
                {t.assignee ? (
                  <span className="flex items-center gap-2 text-[15px]">
                    <Avatar name={t.assignee} />
                    {t.assignee}
                    {t.helpers.length > 0 && (
                      <span className="text-xs text-muted" title={`Helpers: ${t.helpers.join(", ")}`}>
                        +{t.helpers.length} {t.helpers.length === 1 ? "helper" : "helpers"}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-sm text-muted">Unassigned</span>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-3.5 text-sm">
                {t.plan ? (
                  <>
                    {PLAN_STATUS_LABEL[t.plan.status]}
                    <span className="block text-xs text-muted">{t.plan.done}/{t.plan.total} steps</span>
                  </>
                ) : (
                  <span className="text-muted">No plan</span>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-3.5">{t.due ? <DueLabel due={t.due} /> : <span className="text-xs text-muted">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
