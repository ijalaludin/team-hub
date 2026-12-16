"use server";

// Thin actions: who is asking, then the service (which re-checks they are a Team Lead).
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/server/auth/session";
import { inviteUser, setUserActive, setUserRole, type ChangeResult, type InviteResult } from "@/server/services/users";

export async function invite(_prev: InviteResult | null, form: FormData): Promise<InviteResult> {
  const result = inviteUser(await getSessionUser(), {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    role: String(form.get("role") ?? ""),
  });
  if (result.ok) revalidatePath("/admin/users");
  return result;
}

export async function changeRole(userId: string, role: string): Promise<ChangeResult> {
  const result = setUserRole(await getSessionUser(), userId, role);
  if (result.ok) revalidatePath("/admin/users");
  return result;
}

export async function changeActive(userId: string, active: boolean): Promise<ChangeResult> {
  const result = setUserActive(await getSessionUser(), userId, active);
  if (result.ok) revalidatePath("/admin/users");
  return result;
}
