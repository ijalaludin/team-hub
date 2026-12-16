// The signed-in user for server components and actions. Re-read from the users table on every request, so
// deactivating someone or changing their role takes effect at once, not when their cookie expires.
import { redirect } from "next/navigation";
import { getUser } from "@/server/data/mock";
import type { User } from "@/lib/types";
import { auth } from "./index";

/** The active signed-in user, or null. */
export async function findSessionUser(): Promise<User | null> {
  const session = await auth();
  const user = getUser(session?.user?.id ?? null);
  return user?.isActive ? user : null;
}

/** The active signed-in user; sends anyone else to /login. */
export async function getSessionUser(): Promise<User> {
  const user = await findSessionUser();
  if (!user) redirect("/login");
  return user;
}
