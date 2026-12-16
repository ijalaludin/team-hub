"use server";

import { revalidatePath } from "next/cache";
import type { PickResult } from "@/components/people/PersonPicker";
import { getSessionUser } from "@/server/auth/session";
import { addRepository, readRepoRows, removeRepository, setProjectOwner, type RepoResult } from "@/server/services/projects";

// Thin action: parse, call the service, respond. Bound to the project key by the page.
export async function changeOwner(key: string, _prev: PickResult | null, form: FormData): Promise<PickResult> {
  const result = setProjectOwner(await getSessionUser(), key, String(form.get("personId") ?? ""));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function addRepo(key: string, _prev: RepoResult | null, form: FormData): Promise<RepoResult> {
  const [repo] = readRepoRows(form);
  const result = addRepository(await getSessionUser(), key, repo ?? { name: "", url: "", defaultBranch: "main" });
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function removeRepo(key: string, repoId: string, _prev: PickResult | null): Promise<PickResult> {
  const result = removeRepository(await getSessionUser(), key, repoId);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
