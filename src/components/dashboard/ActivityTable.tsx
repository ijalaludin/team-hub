"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { Bot, Globe, MoreHorizontal, Search, SlidersHorizontal } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { STATUS_LABEL, TASK_STATUSES, type Source, type TaskStatus } from "@/lib/types";

export interface ActivityRow {
  id: string;
  code: string;
  title: string;
  summary: string;
  author: string;
  status: TaskStatus;
  source: Source;
  date: string; // pre-formatted on the server so server and client render the same text
  time: string;
}

export function ActivityTable({ rows }: { rows: ActivityRow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<TaskStatus | "ALL">("ALL");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (status === "ALL" || r.status === status) &&
        (!q || [r.code, r.title, r.summary, r.author].some((v) => v.toLowerCase().includes(q))),
    );
  }, [rows, query, status]);

  // Rows that remain or appear after a search/filter change fade in quickly; the first render is
  // handled by the page's ScrollMotion (tbody is data-stagger).
  const tbody = useRef<HTMLTableSectionElement>(null);
  const firstRender = useRef(true);
  useGSAP(
    () => {
      if (firstRender.current) {
        firstRender.current = false;
        return;
      }
      const rows = tbody.current ? Array.from(tbody.current.rows) : [];
      gsap.fromTo(
        rows,
        { autoAlpha: 0, y: prefersReducedMotion() ? 0 : 8 },
        { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.03, ease: "power2.out", clearProps: "transform", overwrite: true },
      );
    },
    { dependencies: [query, status], scope: tbody },
  );

  return (
    <section data-reveal className="rounded-[28px] bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-semibold tracking-tight">Recent progress</h2>
        <label className="flex h-11 w-full items-center gap-2 rounded-full border border-line px-4 sm:w-60">
          <Search className="size-[18px] text-ink-2" strokeWidth={1.75} />
          <span className="sr-only">Search progress updates</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full bg-transparent text-[15px] outline-none placeholder:text-ink-2"
          />
        </label>
        <label className="relative flex h-11 items-center gap-2 rounded-full border border-line pl-4 pr-3">
          <span className="sr-only">Filter by status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as TaskStatus | "ALL")}
            className="appearance-none bg-transparent pr-6 text-[15px] outline-none"
          >
            <option value="ALL">Filter</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <SlidersHorizontal className="pointer-events-none absolute right-3 size-[18px]" strokeWidth={1.75} />
        </label>
      </div>

      <div className="relative mt-5 overflow-x-auto rounded-[20px] border border-line">
        <table className="w-full min-w-[640px] text-left">
          <thead className="bg-surface-2 text-sm text-ink-2">
            <tr>
              <th className="px-5 py-3.5 font-normal">Task</th>
              <th className="px-3 py-3.5 font-normal">Update</th>
              <th className="px-3 py-3.5 font-normal">Developer</th>
              <th className="px-3 py-3.5 font-normal">Status</th>
              <th className="px-3 py-3.5 font-normal">Date</th>
              <th className="w-12 px-3 py-3.5"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody ref={tbody} data-stagger className="divide-y divide-line">
            {visible.map((r) => (
              <tr key={r.id} className="hover:bg-surface-2/60">
                <td className="whitespace-nowrap px-5 py-3.5">
                  <Link href={`/tasks/${r.code}`} className="text-[15px] font-medium hover:underline">
                    {r.code}
                  </Link>
                </td>
                <td className="max-w-[280px] px-3 py-3.5">
                  <span className="flex items-center gap-3">
                    <span
                      className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2"
                      title={r.source === "API" ? "Posted by an AI tool via the API" : "Posted from the web"}
                    >
                      {r.source === "API" ? (
                        <Bot className="size-4 text-[var(--forest-1)]" strokeWidth={1.75} />
                      ) : (
                        <Globe className="size-4 text-ink-2" strokeWidth={1.75} />
                      )}
                      <span className="sr-only">{r.source === "API" ? "API" : "Web"}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[15px]">{r.title}</span>
                      <span className="block truncate text-xs text-muted">{r.summary}</span>
                    </span>
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-3.5">
                  <span className="flex items-center gap-2 text-[15px]">
                    <Avatar name={r.author} />
                    {r.author}
                  </span>
                </td>
                <td className="px-3 py-3.5"><StatusLabel status={r.status} /></td>
                <td className="whitespace-nowrap px-3 py-3.5 text-[15px]">
                  {r.date}
                  <span className="block text-xs text-muted">{r.time}</span>
                </td>
                <td className="px-3 py-3.5">
                  <button type="button" aria-label={`More actions for ${r.code}`} className="grid size-8 place-items-center rounded-full text-ink-2 hover:bg-surface-3">
                    <MoreHorizontal className="size-[18px]" />
                  </button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-sm text-muted">
                  {rows.length === 0
                    ? "No progress reports yet. They appear here as work on tasks moves."
                    : "No progress updates match. Clear the search or filter."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
