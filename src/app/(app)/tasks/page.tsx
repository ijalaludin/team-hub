import Link from "next/link";
import { Plus } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { parseTaskParams } from "@/components/tasks/filters";
import { TaskBrowser } from "@/components/tasks/TaskBrowser";
import { listAllTasks } from "@/server/services/projects";

export const dynamic = "force-dynamic";

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { tasks, assignees, projects } = listAllTasks();
  const { view, filters } = parseTaskParams(await searchParams, "list");
  const open = tasks.filter((t) => t.status !== "DONE").length;
  const overdue = tasks.filter((t) => t.due?.tone === "overdue").length;

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Tasks</h1>
          <p className="mt-1 text-[15px] text-ink-2 sm:text-base">
            {tasks.length} tasks across {projects.length} {projects.length === 1 ? "project" : "projects"} · {open} open
            {overdue > 0 && <> · <span className="text-danger">{overdue} overdue</span></>}
          </p>
        </div>
        <Link
          href="/tasks/new"
          className="flex h-11 items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-lime-ink hover:bg-lime-strong"
        >
          <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
          Propose task
        </Link>
      </header>

      <TaskBrowser
        tasks={tasks}
        assignees={assignees}
        projects={projects}
        defaultView="list"
        initialView={view}
        initialFilters={filters}
      />
    </ScrollMotion>
  );
}
