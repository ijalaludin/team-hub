// Needs its own route: without it, /tasks/new would be read as a task code by /tasks/[code].
import { ProposeTaskPage } from "@/components/tasks/ProposeTaskPage";

export const dynamic = "force-dynamic";

export default async function NewTaskPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  return <ProposeTaskPage projectKey={project?.toUpperCase()} back={{ href: "/tasks", label: "Tasks" }} />;
}
