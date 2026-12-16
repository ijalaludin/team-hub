"use server";

import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { lookupMondayItem, type MondayLookup } from "@/server/services/monday";
import { createTask, readProposeValues, type ProposeResult } from "@/server/services/tasks";

// Thin actions: parse, call the service, respond (BLUEPRINT §7 conventions).
export async function proposeTask(_prev: ProposeResult | null, form: FormData): Promise<ProposeResult> {
  const user = await getSessionUser();
  const values = readProposeValues(form);
  // A monday.com link with no title or ticket typed: take them from the item.
  if (values.mondayUrl && (!values.title || !values.ticket)) {
    const item = await lookupMondayItem(values.mondayUrl);
    if (item.ok) {
      values.title ||= item.name;
      values.ticket ||= item.ticket;
    }
  }
  const result = createTask(user, values);
  if (result.ok) redirect(`/tasks/${result.code}?created=1`);
  return result;
}

/** The form asks for the item's name as soon as a monday.com link is pasted. Signed-in members only. */
export async function lookupMonday(url: string): Promise<MondayLookup> {
  await getSessionUser();
  return lookupMondayItem(String(url).slice(0, 500));
}
