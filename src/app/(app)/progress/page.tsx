import Link from "next/link";
import { BellOff, Bot } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { ProgressFeed, type FeedFilters } from "@/components/tasks/ProgressFeed";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { StatusLabel } from "@/components/ui/StatusLabel";
import { getProgressFeed, QUIET_DAYS } from "@/server/services/progress";

export const dynamic = "force-dynamic";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

// Parsed here, not imported from the client component: a server page can't call a "use client" export.
function parseFilters(p: Params, authors: string[], projectKeys: string[]): FeedFilters {
  const project = one(p.project).toUpperCase();
  const author = one(p.author);
  const source = one(p.source).toUpperCase();
  return {
    project: projectKeys.includes(project) ? project : "ALL",
    author: authors.includes(author) ? author : "ALL",
    source: source === "WEB" || source === "API" ? source : "ALL",
    blockers: one(p.blockers) === "1",
  };
}

export default async function ProgressPage({ searchParams }: { searchParams: Promise<Params> }) {
  const feed = getProgressFeed();
  const filters = parseFilters(await searchParams, feed.authors, feed.projects.map((p) => p.key));
  const { stats } = feed;

  const tiles = [
    { label: "Reports", value: stats.total, note: "all time" },
    { label: "Last 7 days", value: stats.lastWeek, note: stats.lastWeek ? "keep them coming" : "quiet week" },
    { label: "From AI tools", value: stats.viaApi, note: `${stats.total ? Math.round((stats.viaApi / stats.total) * 100) : 0}% posted via the API` },
    { label: "With blockers", value: stats.withBlockers, note: stats.withBlockers ? "see the red notes" : "none reported", alert: stats.withBlockers > 0 },
  ];

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Progress</h1>
        <p className="mt-1 text-[15px] text-ink-2 sm:text-base">What changed across every task, newest first.</p>
      </header>

      <section data-reveal data-stagger aria-label="Progress summary" className="grid grid-cols-2 gap-3 rounded-[28px] bg-surface p-3 sm:grid-cols-4">
        {tiles.map((s, i) => (
          <div key={s.label} className={`rounded-[22px] p-4 ${i === 0 ? "featured-forest text-white" : "bg-surface-2"}`}>
            <p className={`text-sm ${i === 0 ? "text-white/85" : "text-ink-2"}`}>{s.label}</p>
            <p className={`mt-3 text-[30px] font-semibold leading-none tracking-tight ${s.alert ? "text-danger" : ""}`}>
              <span data-count={s.value}>{s.value}</span>
            </p>
            <p className={`mt-1.5 text-xs ${i === 0 ? "text-white/75" : "text-muted"}`}>{s.note}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          <ProgressFeed
            entries={feed.entries}
            dayLabels={feed.dayLabels}
            authors={feed.authors}
            projects={feed.projects}
            initialFilters={filters}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6 xl:col-span-4">
          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <BellOff className="size-5" strokeWidth={1.75} aria-hidden="true" />
              Going quiet
            </h2>
            <p className="mt-1 text-sm text-muted">Active tasks with no report in {QUIET_DAYS}+ days.</p>
            {feed.quiet.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-ok-soft p-3 text-sm text-ok">Every active task reported recently.</p>
            ) : (
              <ul data-stagger className="mt-3 flex flex-col gap-1">
                {feed.quiet.map((q) => (
                  <li key={q.code}>
                    <Link href={`/tasks/${q.code}`} className="flex items-center gap-3 rounded-2xl p-2.5 hover:bg-surface-2">
                      {q.assignee ? <Avatar name={q.assignee} /> : <span className="size-7 shrink-0 rounded-full bg-surface-3" aria-hidden="true" />}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-xs text-muted">
                          <span className="font-semibold text-ink">{q.code}</span>
                          {q.lastLabel}
                        </span>
                        <span className="block truncate text-sm">{q.title}</span>
                      </span>
                      <StatusLabel status={q.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <Bot className="size-5" strokeWidth={1.75} aria-hidden="true" />
              Reporting from an AI tool
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Open a task and use <span className="font-medium text-ink">Copy for AI</span>. The brief ends with the exact call your
              AI tool makes to post a report here, using your personal API token.
            </p>
            <Link href="/tasks?status=in_progress" className="mt-4 inline-flex h-10 items-center rounded-full bg-surface-2 px-4 text-sm font-medium hover:bg-surface-3">
              Tasks in progress
            </Link>
          </Card>
        </div>
      </div>
    </ScrollMotion>
  );
}
