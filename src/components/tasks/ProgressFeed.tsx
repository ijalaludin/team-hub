"use client";

// The cross-task progress feed: reports grouped by day, newest first, with filters kept in the URL
// (history.replaceState, no server round trip). The page parses the initial filters from searchParams.
import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { ProgressItem } from "@/components/tasks/ProgressItem";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import type { FeedEntry } from "@/server/services/progress";

export interface FeedFilters {
  project: string; // "ALL" or key
  author: string; // "ALL" or name
  source: "ALL" | "WEB" | "API";
  blockers: boolean;
}
export const NO_FEED_FILTERS: FeedFilters = { project: "ALL", author: "ALL", source: "ALL", blockers: false };

interface Props {
  entries: FeedEntry[];
  dayLabels: Record<string, string>;
  authors: string[];
  projects: { key: string; name: string }[];
  initialFilters: FeedFilters;
}

export function ProgressFeed({ entries, dayLabels, authors, projects, initialFilters }: Props) {
  const [f, setF] = useState<FeedFilters>(initialFilters);
  const set = <K extends keyof FeedFilters>(k: K, v: FeedFilters[K]) => setF((x) => ({ ...x, [k]: v }));

  const visible = useMemo(
    () =>
      entries.filter(
        (e) =>
          (f.project === "ALL" || e.task.projectKey === f.project) &&
          (f.author === "ALL" || e.author === f.author) &&
          (f.source === "ALL" || e.source === f.source) &&
          (!f.blockers || !!e.blockers),
      ),
    [entries, f],
  );
  const days = useMemo(() => {
    const map = new Map<string, FeedEntry[]>();
    for (const e of visible) map.set(e.day, [...(map.get(e.day) ?? []), e]);
    return [...map.entries()];
  }, [visible]);
  const active = (Object.keys(NO_FEED_FILTERS) as (keyof FeedFilters)[]).filter((k) => f[k] !== NO_FEED_FILTERS[k]).length;

  useEffect(() => {
    const q = new URLSearchParams();
    if (f.project !== "ALL") q.set("project", f.project);
    if (f.author !== "ALL") q.set("author", f.author);
    if (f.source !== "ALL") q.set("source", f.source.toLowerCase());
    if (f.blockers) q.set("blockers", "1");
    const url = `${window.location.pathname}${q.size ? `?${q}` : ""}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url);
  }, [f]);

  // Re-animate when the shown reports change; the first render is handled by the page's ScrollMotion.
  const results = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useGSAP(
    () => {
      if (first.current) {
        first.current = false;
        return;
      }
      const items = results.current?.querySelectorAll("li, h3");
      if (!items?.length) return;
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: prefersReducedMotion() ? 0 : 10 },
        { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.04, ease: "power2.out", clearProps: "transform", overwrite: true },
      );
    },
    { dependencies: [visible.map((e) => e.id).join()], scope: results },
  );

  return (
    <section data-reveal aria-label="Progress reports" className="flex flex-col gap-5 rounded-[28px] bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-semibold tracking-tight">Reports</h2>
        <Select label="Project" value={f.project} onChange={(v) => set("project", v)}>
          <option value="ALL">All projects</option>
          {projects.map((p) => <option key={p.key} value={p.key}>{p.key} · {p.name}</option>)}
        </Select>
        <Select label="Person" value={f.author} onChange={(v) => set("author", v)}>
          <option value="ALL">Everyone</option>
          {authors.map((a) => <option key={a} value={a}>{a}</option>)}
        </Select>
        <Select label="Source" value={f.source} onChange={(v) => set("source", v as FeedFilters["source"])}>
          <option value="ALL">Web and API</option>
          <option value="WEB">Web</option>
          <option value="API">AI tools (API)</option>
        </Select>
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-[15px]">
          <input type="checkbox" checked={f.blockers} onChange={(e) => set("blockers", e.target.checked)} className="size-4 accent-[var(--danger)]" />
          With blockers
        </label>
        {active > 0 && (
          <button
            type="button"
            onClick={() => setF(NO_FEED_FILTERS)}
            className="flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
            Clear {active > 1 ? `${active} filters` : "filter"}
          </button>
        )}
      </div>
      <p className="-mt-2 text-sm text-muted" aria-live="polite">
        {visible.length} of {entries.length} reports
      </p>

      <div ref={results}>
        {visible.length === 0 ? (
          <div className="rounded-[20px] bg-surface-2 px-5 py-12 text-center">
            <p className="text-[15px] font-medium">{entries.length ? "No reports match these filters" : "No progress reports yet"}</p>
            {entries.length > 0 && (
              <button type="button" onClick={() => setF(NO_FEED_FILTERS)} className="mt-2 text-sm text-ink-2 underline hover:text-ink">
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {days.map(([day, items]) => (
              <div key={day}>
                <h3 className="sticky top-0 z-10 -mx-1 mb-4 bg-surface px-1 py-1 text-sm font-semibold text-ink-2">{dayLabels[day]}</h3>
                <ol data-stagger className="flex flex-col">
                  {items.map((e, i) => (
                    <ProgressItem key={e.id} entry={e} last={i === items.length - 1} task={e.task} />
                  ))}
                </ol>
              </div>
            ))}
          </div>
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
