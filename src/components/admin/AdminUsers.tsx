"use client";

// /admin/users: invite form and the user table (role, deactivate/reactivate). Rules live in services/users.ts;
// this only reflects them (your own row is read-only) and shows what the server says.
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, UserPlus } from "lucide-react";
import { changeActive, changeRole, invite } from "@/app/(app)/admin/users/actions";
import { CopyText } from "@/components/tasks/CopyText";
import { Avatar } from "@/components/ui/Avatar";
import type { Role } from "@/lib/types";
import type { AdminUserRow, InviteResult } from "@/server/services/users";

const ROLE_LABEL: Record<Role, string> = { TEAM_LEAD: "Team Lead", DEVELOPER: "Developer" };
const field =
  "mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface px-4 text-[15px] outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-danger";

export function AdminUsers({ rows, meId }: { rows: AdminUserRow[]; meId: string }) {
  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <section data-reveal aria-labelledby="users-heading" className="min-w-0 rounded-[28px] bg-surface p-5 sm:p-6 xl:col-span-8">
        <h2 id="users-heading" className="text-xl font-semibold tracking-tight">
          People
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className="pb-2 font-medium">Person</th>
                <th scope="col" className="pb-2 font-medium">Role</th>
                <th scope="col" className="pb-2 font-medium">Open tasks</th>
                <th scope="col" className="pb-2 font-medium">Joined</th>
                <th scope="col" className="pb-2 text-right font-medium">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <UserRow key={r.id} row={r} isMe={r.id === meId} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-muted">
          Changes apply on the person&apos;s next page load. Preview build: they&apos;re kept in memory until the dev server restarts.
        </p>
      </section>

      <div className="xl:col-span-4">
        <InviteCard />
      </div>
    </div>
  );
}

function UserRow({ row: r, isMe }: { row: AdminUserRow; isMe: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const run = (fn: () => Promise<{ ok: boolean; errors?: { form?: string } }>) =>
    start(async () => {
      const res = await fn();
      setError(res.ok ? null : (res.errors?.form ?? "That didn't work."));
      setConfirming(false);
    });

  return (
    <tr className={`${r.isActive ? "" : "text-ink-2"} align-top`}>
      <td className="py-3 pr-4">
        <span className="flex items-center gap-3">
          <span className={r.isActive ? "" : "opacity-60"}>
            <Avatar name={r.name} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 font-medium">
              {r.name}
              {isMe && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-2">You</span>}
              {!r.isActive && <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs font-medium text-ink-2">Deactivated</span>}
            </span>
            <span className="block truncate text-xs text-muted">{r.email}</span>
          </span>
        </span>
        {error && (
          <p role="alert" className="mt-2 text-xs text-danger">
            {error}
          </p>
        )}
      </td>
      <td className="py-3 pr-4">
        {isMe || !r.isActive ? (
          <span className="inline-block py-2">{ROLE_LABEL[r.role]}</span>
        ) : (
          <label>
            <span className="sr-only">Role for {r.name}</span>
            <select
              value={r.role}
              disabled={pending}
              onChange={(e) => {
                const role = e.target.value;
                run(() => changeRole(r.id, role));
              }}
              className="h-10 rounded-full border border-line bg-surface px-3 text-sm outline-none focus:border-ink disabled:opacity-60"
            >
              <option value="TEAM_LEAD">Team Lead</option>
              <option value="DEVELOPER">Developer</option>
            </select>
          </label>
        )}
      </td>
      <td className="py-3 pr-4">
        {r.openTasks.length === 0 ? (
          <span className="inline-block py-2 text-muted">None</span>
        ) : (
          <span className="flex flex-wrap gap-1 py-1.5">
            {r.openTasks.map((c) => (
              <Link key={c} href={`/tasks/${c}`} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-xs font-semibold hover:bg-surface-3">
                {c}
              </Link>
            ))}
          </span>
        )}
      </td>
      <td className="whitespace-nowrap py-3 pr-4">
        <span className="inline-block py-2">{r.joinedLabel}</span>
      </td>
      <td className="py-3 text-right">
        {isMe ? (
          <span className="inline-block py-2 text-xs text-muted">—</span>
        ) : pending ? (
          <Loader2 className="ml-auto mt-2 size-4 animate-spin text-ink-2" aria-label="Saving" />
        ) : !r.isActive ? (
          <button type="button" onClick={() => run(() => changeActive(r.id, true))} className="h-10 rounded-full px-3 text-sm font-medium hover:bg-surface-2">
            Reactivate
          </button>
        ) : r.openTasks.length > 0 ? (
          <span className="inline-block max-w-32 py-1.5 text-xs leading-snug text-muted">Reassign their tasks to deactivate</span>
        ) : confirming ? (
          <span className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => run(() => changeActive(r.id, false))}
              className="h-10 rounded-full bg-danger-soft px-3 text-sm font-medium text-danger"
            >
              Confirm
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="h-10 rounded-full px-3 text-sm hover:bg-surface-2">
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Deactivate ${r.name}`}
            className="h-10 rounded-full px-3 text-sm font-medium text-danger hover:bg-danger-soft"
          >
            Deactivate
          </button>
        )}
      </td>
    </tr>
  );
}

function InviteCard() {
  const [state, action, pending] = useActionState<InviteResult | null, FormData>(invite, null);
  const errors = state && !state.ok ? state.errors : {};
  const values = state && !state.ok ? state.values : { name: "", email: "", role: "DEVELOPER" };
  const form = useRef<HTMLFormElement>(null);
  // Fresh form after a successful invite; keyed so the inputs pick up returned values after an error.
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    if (state?.ok) setFormKey((k) => k + 1);
  }, [state]);

  return (
    <section data-reveal aria-labelledby="invite-heading" className="flex flex-col gap-4 rounded-[28px] bg-surface p-5 sm:p-6 xl:sticky xl:top-6">
      <h2 id="invite-heading" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
        <UserPlus className="size-5" strokeWidth={1.75} aria-hidden="true" />
        Invite someone
      </h2>

      {state?.ok && (
        <div role="status" className="rounded-2xl bg-ok-soft p-4 text-sm">
          <p className="font-semibold text-ok">
            {state.user.name} can sign in as {state.user.role === "TEAM_LEAD" ? "a Team Lead" : "a developer"}.
          </p>
          <p className="mt-1 text-ink-2">
            Send them their email ({state.user.email}) and this temporary password. It&apos;s shown only once.
          </p>
          <div className="mt-3">
            <CopyText text={state.tempPassword} label="temporary password" />
          </div>
        </div>
      )}

      <form key={formKey} ref={form} action={action} noValidate className="flex flex-col gap-4">
        <label className="block">
          <span className="text-sm font-medium">Full name</span>
          <input name="name" defaultValue={values.name} autoComplete="off" aria-invalid={!!errors.name} aria-describedby={errors.name ? "invite-name-error" : undefined} className={field} />
          {errors.name && <p id="invite-name-error" className="mt-1.5 text-sm text-danger">{errors.name}</p>}
        </label>
        <label className="block">
          <span className="text-sm font-medium">Email</span>
          <input name="email" type="email" inputMode="email" autoComplete="off" defaultValue={values.email} aria-invalid={!!errors.email} aria-describedby={errors.email ? "invite-email-error" : undefined} className={field} />
          {errors.email && <p id="invite-email-error" className="mt-1.5 text-sm text-danger">{errors.email}</p>}
        </label>
        <label className="block">
          <span className="text-sm font-medium">Role</span>
          <select name="role" defaultValue={values.role} aria-invalid={!!errors.role} className={field}>
            <option value="DEVELOPER">Developer</option>
            <option value="TEAM_LEAD">Team Lead</option>
          </select>
          {errors.role && <p className="mt-1.5 text-sm text-danger">{errors.role}</p>}
        </label>
        {errors.form && (
          <p role="alert" className="text-sm text-danger">
            {errors.form}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="flex h-12 items-center justify-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-semibold text-inverse-ink disabled:opacity-70"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {pending ? "Inviting…" : "Invite"}
        </button>
      </form>
      <p className="text-xs text-muted">
        There&apos;s no email sending yet, so you pass the password on yourself. They&apos;ll change it in Settings once passwords can be changed.
      </p>
    </section>
  );
}
