import { notFound } from "next/navigation";
import { ProposeTaskPage } from "@/components/tasks/ProposeTaskPage";
import { projectExists } from "@/server/services/tasks";

export const dynamic = "force-dynamic";

export default async function NewProjectTaskPage({ params }: { params: Promise<{ key: string }> }) {
  const key = (await params).key.toUpperCase();
  if (!projectExists(key)) notFound();
  return <ProposeTaskPage projectKey={key} back={{ href: `/projects/${key}`, label: "Back to the board" }} />;
}
