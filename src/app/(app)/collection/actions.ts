"use server";

import { revalidatePath } from "next/cache";
import { COLLECTION_ENABLED } from "@/lib/features";
import { getSessionUser } from "@/server/auth/session";
import { openChest, type OpenResult } from "@/server/services/rewards";

// Thin action: parse, call the service, respond. Refreshing the layout clears the top bar's chest dot.
export async function openChestAction(chestId: string): Promise<OpenResult> {
  if (!COLLECTION_ENABLED) return { ok: false, error: "Chests open once the Collection launches." };
  const result = openChest(await getSessionUser(), String(chestId));
  if (result.ok && !result.alreadyOpen) revalidatePath("/", "layout");
  return result;
}
