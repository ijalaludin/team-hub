"use client";

// "Pick a person and save": the project owner, a task's assignee, a new helper. The server action (bound to its
// project or task) checks permissions and returns a message; a successful change refreshes the page behind it.
import { useActionState, useId, useState } from "react";
import { Loader2, X } from "lucide-react";

export type PickResult = { ok: true; message: string } | { ok: false; error: string };
type Action = (prev: PickResult | null, form: FormData) => Promise<PickResult>;

export function PersonPicker({
  action,
  label,
  options,
  value = "",
  noneLabel,
  placeholder,
  submitLabel = "Save",
}: {
  action: Action;
  label: string;
  options: { id: string; name: string }[];
  value?: string;
  noneLabel?: string; // offer "nobody" (unassign / no owner) under this label
  placeholder?: string; // shown first when nobody is picked and "nobody" isn't a valid choice
  submitLabel?: string;
}) {
  const [state, run, pending] = useActionState<PickResult | null, FormData>(action, null);
  const [picked, setPicked] = useState(value);
  const id = useId();
  const unchanged = picked === value;

  return (
    <form action={run} className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-muted">
        {label}
      </label>
      <div className="flex gap-2">
        <select
          id={id}
          name="personId"
          value={picked}
          onChange={(e) => setPicked(e.target.value)}
          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-ink"
        >
          {noneLabel !== undefined ? <option value="">{noneLabel}</option> : <option value="" disabled>{placeholder ?? "Choose someone"}</option>}
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending || unchanged}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-inverse px-3.5 text-sm font-medium text-inverse-ink hover:opacity-90 disabled:opacity-40"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {submitLabel}
        </button>
      </div>
      <p aria-live="polite" className={`min-h-0 text-xs ${state?.ok ? "text-ok" : "text-danger"}`}>
        {state && (state.ok ? state.message : state.error)}
      </p>
    </form>
  );
}

/** A small "remove" button, e.g. to drop a helper or a repository. A refusal shows as text under it. */
export function RemoveButton({ action, label }: { action: Action; label: string }) {
  const [state, run, pending] = useActionState<PickResult | null, FormData>(action, null);
  const error = state && !state.ok ? state.error : null;
  return (
    <form action={run} className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="submit"
        disabled={pending}
        aria-label={label}
        title={label}
        className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-surface-3 hover:text-danger disabled:opacity-50"
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <X className="size-3.5" strokeWidth={2} aria-hidden="true" />}
      </button>
      {error && (
        <p role="alert" className="max-w-52 text-right text-xs text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
