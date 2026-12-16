import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { NewProjectForm } from "@/components/projects/NewProjectForm";
import { Card } from "@/components/ui/Card";
import { getSessionUser } from "@/server/auth/session";
import { listMemberChoices } from "@/server/services/projects";

export const dynamic = "force-dynamic";

export default async function NewProjectPage() {
  const user = await getSessionUser();
  const lead = user.role === "TEAM_LEAD";
  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal className="flex flex-col gap-4">
        <Link href="/projects" className="flex w-fit items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Projects
        </Link>
        <div>
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">New project</h1>
          <p className="mt-1 max-w-3xl text-[15px] text-ink-2 sm:text-base">A project groups tasks that live in one repository.</p>
        </div>
      </header>
      <Card>
        {lead ? (
          <NewProjectForm members={listMemberChoices()} />
        ) : (
          <>
            <p className="text-[15px] font-medium">Team Leads only</p>
            <p className="mt-1 text-sm text-ink-2">Ask a Team Lead to create the project you need.</p>
          </>
        )}
      </Card>
    </ScrollMotion>
  );
}
