// User administration for Team Leads (BLUEPRINT §3 "Manage users, invite people, set roles", §5 /admin/users,
// §7 GET/POST/PATCH /users; module: users). Every function re-checks the actor: never trust the UI.
// Changes are in memory until the database exists (see src/server/data/mock.ts).
import bcrypt from "bcryptjs";
import { randomBytes, randomInt } from "node:crypto";
import { addUser, findUserByEmail, getUser, listProjects, listTasks, listUsers, patchTask, updateUser } from "@/server/data/mock";
import { ROLES, type Role, type User } from "@/lib/types";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isTeamLead = (u: User | null | undefined) => !!u && u.isActive && u.role === "TEAM_LEAD";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  joinedLabel: string;
  openTasks: string[]; // codes of tasks assigned and not done
}

export function listAdminUsers(): AdminUserRow[] {
  const tasks = listTasks();
  return listUsers()
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      joinedLabel: dayFormat.format(new Date(u.createdAt)),
      openTasks: tasks.filter((t) => t.assigneeId === u.id && t.status !== "DONE").map((t) => t.code),
      ownedProjects: listProjects().filter((p) => p.ownerId === u.id).map((p) => p.key),
    }))
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "TEAM_LEAD" ? -1 : 1));
}

type Fail<F extends string> = { ok: false; errors: Partial<Record<F | "form", string>> };
const deny = { ok: false as const, errors: { form: "Only an active Team Lead can manage users." } };

export interface InviteValues {
  name: string;
  email: string;
  role: string;
}
export type InviteResult =
  | { ok: true; user: { name: string; email: string; role: Role }; tempPassword: string }
  | (Fail<keyof InviteValues> & { values: InviteValues });

// No look-alike characters (0/O, 1/l/I), so the password can be read out or typed from a screen.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function tempPassword(length = 14) {
  return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

export function inviteUser(actor: User, raw: InviteValues, now = new Date()): InviteResult {
  const values = { name: raw.name.trim().replace(/\s+/g, " "), email: raw.email.trim().toLowerCase(), role: raw.role };
  if (!isTeamLead(actor)) return { ...deny, values };
  const errors: Partial<Record<keyof InviteValues | "form", string>> = {};
  if (values.name.length < 2 || values.name.length > 80) errors.name = "Enter their full name.";
  if (!EMAIL.test(values.email) || values.email.length > 254) errors.email = "Enter a valid email address.";
  else if (findUserByEmail(values.email)) errors.email = "Someone already has this email.";
  if (!ROLES.includes(values.role as Role)) errors.role = "Choose a role.";
  if (Object.keys(errors).length) return { ok: false, errors, values };

  const password = tempPassword();
  const user: User = {
    id: `usr_${randomBytes(6).toString("hex")}`,
    email: values.email,
    name: values.name,
    role: values.role as Role,
    passwordHash: bcrypt.hashSync(password, 10),
    isActive: true,
    createdAt: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
  addUser(user);
  return { ok: true, user: { name: user.name, email: user.email, role: user.role }, tempPassword: password };
}

export type ChangeResult = { ok: true } | Fail<never>;

export function setUserRole(actor: User, userId: string, role: string): ChangeResult {
  if (!isTeamLead(actor)) return deny;
  const target = getUser(userId);
  if (!target) return { ok: false, errors: { form: "That user no longer exists." } };
  if (!ROLES.includes(role as Role)) return { ok: false, errors: { form: "Choose a role." } };
  if (target.id === actor.id) return { ok: false, errors: { form: "You can't change your own role; ask another Team Lead." } };
  const leadsLeft = listUsers().filter((u) => u.isActive && u.role === "TEAM_LEAD" && u.id !== target.id).length;
  if (role !== "TEAM_LEAD" && leadsLeft === 0) return { ok: false, errors: { form: "The team needs at least one active Team Lead." } };
  updateUser(target.id, { role: role as Role });
  return { ok: true };
}

export function setUserActive(actor: User, userId: string, active: boolean): ChangeResult {
  if (!isTeamLead(actor)) return deny;
  const target = getUser(userId);
  if (!target) return { ok: false, errors: { form: "That user no longer exists." } };
  if (target.id === actor.id) return { ok: false, errors: { form: "You can't deactivate yourself." } };
  if (!active) {
    const open = listTasks().filter((t) => t.assigneeId === target.id && t.status !== "DONE");
    if (open.length)
      return { ok: false, errors: { form: `Reassign ${open.map((t) => t.code).join(", ")} first: deactivated people can't hold tasks.` } };
    const owned = listProjects().filter((p) => p.ownerId === target.id);
    if (owned.length)
      return { ok: false, errors: { form: `Change the owner of ${owned.map((p) => p.key).join(", ")} first: deactivated people can't own projects.` } };
    // Helping needs no handover: they simply stop helping on open tasks.
    for (const t of listTasks()) {
      if (t.status !== "DONE" && t.helperIds.includes(target.id)) patchTask(t.id, { helperIds: t.helperIds.filter((id) => id !== target.id) });
    }
  }
  updateUser(target.id, { isActive: active });
  return { ok: true };
}
