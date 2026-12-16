// Shared by /tasks/new and /projects/[key]/new.
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { ProposeTaskForm } from "@/components/tasks/ProposeTaskForm";
import { getSessionUser } from "@/server/auth/session";
import { getProposeFormData } from "@/server/services/tasks";

export async function ProposeTaskPage({ projectKey, back }: { projectKey?: string; back: { href: string; label: string } }) {
  const user = await getSessionUser();
  const data = getProposeFormData(user);
  const lead = data.canAssign;
  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal className="flex flex-col gap-4">
        <Link href={back.href} className="flex w-fit items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          {back.label}
        </Link>
        <div>
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">{lead ? "New task" : "Propose a task"}</h1>
          <p className="mt-1 max-w-3xl text-[15px] text-ink-2 sm:text-base">
            {lead
              ? "Record a task or enhancement. Assign it now, or leave it in the backlog."
              : "Suggest a task or enhancement. It lands in the backlog for a Team Lead to prioritise and assign."}
          </p>
        </div>
      </header>
      {data.projects.length === 0 ? (
        <Card>
          <p className="text-[15px] font-medium">No projects yet</p>
          <p className="mt-1 text-sm text-ink-2">Every task belongs to a project, so one has to exist before tasks can be added.</p>
          {lead && (
            <Link href="/projects/new" className="mt-4 flex h-11 w-fit items-center gap-2 rounded-full bg-lime px-4 text-sm font-semibold text-lime-ink hover:bg-lime-strong">
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              New project
            </Link>
          )}
        </Card>
      ) : (
        <ProposeTaskForm data={data} initialProject={projectKey} />
      )}
    </ScrollMotion>
  );
}
