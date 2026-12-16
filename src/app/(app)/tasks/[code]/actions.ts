"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { postProgress, readReportValues, type ReportResult } from "@/server/services/progress";
import { importPlan, type PlanImportResult } from "@/server/services/plans";
import { assignTask, changeHelper, setTaskRepos } from "@/server/services/tasks";
import type { PickResult } from "@/components/people/PersonPicker";

// Thin action: parse, call the service, respond (BLUEPRINT §7 conventions). Bound to the task code by the form.
export async function postReport(code: string, _prev: ReportResult | null, form: FormData): Promise<ReportResult> {
  const result = postProgress(await getSessionUser(), code, readReportValues(form));
  if (result.ok) {
    revalidatePath("/", "layout");
    redirect(`/tasks/${encodeURIComponent(code.toUpperCase())}?${result.chestAwarded ? "chest=1" : "reported=1"}#progress`);
  }
  return result;
}

export async function submitPlan(code: string, _prev: PlanImportResult | null, form: FormData): Promise<PlanImportResult> {
  const result = importPlan(await getSessionUser(), code, String(form.get("bundle") ?? ""));
  if (result.ok) {
    revalidatePath("/", "layout");
    redirect(`/tasks/${encodeURIComponent(code.toUpperCase())}?plan=1#plan`);
  }
  return result;
}

export async function changeAssignee(code: string, _prev: PickResult | null, form: FormData): Promise<PickResult> {
  const result = assignTask(await getSessionUser(), code, String(form.get("personId") ?? ""));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function addHelper(code: string, _prev: PickResult | null, form: FormData): Promise<PickResult> {
  const result = changeHelper(await getSessionUser(), code, String(form.get("personId") ?? ""), true);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function removeHelper(code: string, helperId: string, _prev: PickResult | null): Promise<PickResult> {
  const result = changeHelper(await getSessionUser(), code, helperId, false);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function changeRepos(code: string, _prev: PickResult | null, form: FormData): Promise<PickResult> {
  const result = setTaskRepos(await getSessionUser(), code, form.getAll("repoIds").map(String));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
