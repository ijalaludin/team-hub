"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/server/auth/session";
import { removeMondayToken, saveMondayToken, saveTicketPrefix, testCurrentMondayToken, type MondayTest } from "@/server/services/monday";

export type MondayActionResult = { intent: "save" | "test" | "remove"; result: MondayTest | { ok: boolean; message: string } };

// Thin action: one form, three buttons (intent). The token is read here and never sent back.
export async function mondayAction(_prev: MondayActionResult | null, form: FormData): Promise<MondayActionResult> {
  const user = await getSessionUser();
  const intent = form.get("intent") === "remove" ? "remove" : form.get("intent") === "test" ? "test" : "save";
  const itemUrl = String(form.get("itemUrl") ?? "").trim().slice(0, 500);
  if (intent === "remove") {
    const result = removeMondayToken(user);
    if (result.ok) revalidatePath("/", "layout");
    return { intent, result };
  }
  if (intent === "test") return { intent, result: await testCurrentMondayToken(user, itemUrl) };
  const result = await saveMondayToken(user, String(form.get("token") ?? ""), itemUrl);
  if (result.ok) revalidatePath("/", "layout");
  return { intent, result };
}

export async function ticketPrefixAction(_prev: { ok: boolean; message: string } | null, form: FormData): Promise<{ ok: boolean; message: string }> {
  const result = saveTicketPrefix(await getSessionUser(), String(form.get("prefix") ?? ""));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
