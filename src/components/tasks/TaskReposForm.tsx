"use client";

// Change which of the project's repositories a task touches (assignee, project owner or Team Lead).
import { useActionState, useState } from "react";
import { FolderGit2, Loader2 } from "lucide-react";
import type { PickResult } from "@/components/people/PersonPicker";

export function TaskReposForm({
  action,
  repos,
  selected,
}: {
  action: (prev: PickResult | null, form: FormData) => Promise<PickResult>;
  repos: { id: string; name: string; label: string }[];
  selected: string[];
}) {
  const [state, run, pending] = useActionState<PickResult | null, FormData>(action, null);
  const [on, setOn] = useState(selected);
  const changed = on.length !== selected.length || on.some((id) => !selected.includes(id));

  return (
    <form action={run} className="flex flex-col gap-2">
      <fieldset>
        <legend className="text-xs text-muted">Repositories this task changes</legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {repos.map((r) => {
            const checked = on.includes(r.id);
            return (
              <label
                key={r.id}
                title={r.label}
                className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${
                  checked ? "border-ink bg-inverse text-inverse-ink" : "border-line hover:bg-surface-2"
                }`}
              >
                <input
                  type="checkbox"
                  name="repoIds"
                  value={r.id}
                  checked={checked}
                  onChange={(e) => setOn((xs) => (e.target.checked ? [...xs, r.id] : xs.filter((x) => x !== r.id)))}
                  className="sr-only"
                />
                <FolderGit2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-mono font-semibold">{r.name}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {changed && (
        <button
          type="submit"
          disabled={pending || on.length === 0}
          className="flex h-9 w-fit items-center gap-1.5 rounded-xl bg-inverse px-3.5 text-xs font-medium text-inverse-ink hover:opacity-90 disabled:opacity-40"
        >
          {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          Save repositories
        </button>
      )}
      <p aria-live="polite" className={`text-xs ${state?.ok ? "text-ok" : "text-danger"}`}>
        {state && (state.ok ? state.message : state.error)}
        {!state && changed && selected.some((id) => !on.includes(id)) && (
          <span className="text-muted">Owned paths in a removed repository are dropped.</span>
        )}
      </p>
    </form>
  );
}
