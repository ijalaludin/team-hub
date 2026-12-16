"use client";

// Add a repository to an existing project (Team Lead or the project owner; checked on the server).
import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { repoNameFromUrl } from "@/lib/repos";
import type { RepoResult } from "@/server/services/projects";

const field = "h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none placeholder:text-muted focus:border-ink";

export function AddRepoForm({ action }: { action: (prev: RepoResult | null, form: FormData) => Promise<RepoResult> }) {
  const [state, run, pending] = useActionState<RepoResult | null, FormData>(action, null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [branch, setBranch] = useState("main");
  const first = useRef<HTMLInputElement>(null);

  // Keep what was typed after a refusal; clear the form after a success.
  useEffect(() => {
    if (state?.ok) {
      setName("");
      setUrl("");
      setBranch("main");
      setOpen(false);
    }
  }, [state]);
  useEffect(() => {
    if (open) first.current?.focus();
  }, [open]);

  if (!open) {
    return (
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-10 w-fit items-center gap-1.5 rounded-full bg-surface-2 px-4 text-sm font-medium hover:bg-surface-3"
        >
          <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
          Add repository
        </button>
        {state?.ok && <p aria-live="polite" className="text-xs text-ok">{state.message}</p>}
      </div>
    );
  }
  return (
    <form action={run} className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-3">
      <div className="grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)_120px]">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Short name</span>
          <input ref={first} name="repoName" value={name} onChange={(e) => setName(e.target.value.toLowerCase())} maxLength={30} placeholder="api" autoComplete="off" className={`${field} font-mono`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Address</span>
          <input
            name="repoUrl"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => !name && url && setName(repoNameFromUrl(url))}
            placeholder="https://github.com/acme/teamhub-api"
            className={field}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Default branch</span>
          <input name="repoBranch" value={branch} onChange={(e) => setBranch(e.target.value)} className={`${field} font-mono`} />
        </label>
      </div>
      <p aria-live="polite" className="text-xs text-danger">
        {state && !state.ok && state.error}
      </p>
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="flex h-10 items-center gap-1.5 rounded-xl bg-inverse px-4 text-sm font-medium text-inverse-ink hover:opacity-90 disabled:opacity-60">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Add
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-xl px-4 text-sm text-ink-2 hover:bg-surface-3">
          Cancel
        </button>
      </div>
    </form>
  );
}
