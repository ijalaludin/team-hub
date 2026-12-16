"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { createProject, readProjectValues, type CreateProjectResult } from "@/server/services/projects";

// Thin action: parse, call the service, respond (BLUEPRINT §7 conventions).
export async function newProject(_prev: CreateProjectResult | null, form: FormData): Promise<CreateProjectResult> {
  const result = createProject(await getSessionUser(), readProjectValues(form));
  if (result.ok) {
    revalidatePath("/", "layout");
    redirect(`/projects/${result.key}`);
  }
  return result;
}
