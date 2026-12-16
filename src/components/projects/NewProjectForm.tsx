"use client";

// Team Lead: create a project. Validation runs on the server (createProject in services/projects.ts).
// Only types come from the service module: a value import would pull mock data into the browser bundle.
import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, Plus, X } from "lucide-react";
import { MAX_REPOS, repoNameFromUrl } from "@/lib/repos";
import { newProject } from "@/app/(app)/projects/new/actions";
import type { CreateProjectResult, ProjectField, RepoValues } from "@/server/services/projects";

const ORDER: ProjectField[] = ["key", "name", "description", "repos", "ownerId"];
const EMPTY: RepoValues = { name: "", url: "", defaultBranch: "main" };
const field =
  "w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-danger";

export function NewProjectForm({ members }: { members: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<CreateProjectResult | null, FormData>(newProject, null);
  const errors = state && !state.ok ? state.errors : {};
  const values = state && !state.ok ? state.values : undefined;
  // Repository rows are client state so rows can be added and removed; a failed submit brings them back.
  const [repos, setRepos] = useState<RepoValues[]>([EMPTY]);
  useEffect(() => {
    if (values?.repos.length) setRepos(values.repos);
  }, [values]);
  const setRepo = (i: number, patch: Partial<RepoValues>) => setRepos((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state || state.ok) return;
    const first = ORDER.find((f) => state.errors[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first === "repos" ? "repoName" : first}"]`)?.focus();
  }, [state]);

  const a11y = (f: ProjectField) => ({ name: f, id: f, "aria-invalid": !!errors[f], "aria-describedby": errors[f] ? `${f}-error` : `${f}-hint` });
  const note = (f: ProjectField, hint?: string) =>
    errors[f] ? (
      <p id={`${f}-error`} className="mt-1.5 text-sm text-danger">
        {errors[f]}
      </p>
    ) : hint ? (
      <p id={`${f}-hint`} className="mt-1.5 text-sm text-muted">
        {hint}
      </p>
    ) : null;

  // key={...} remounts the inputs with the submitted values after a failed submit (React resets forms after actions).
  return (
    <form ref={form} action={action} noValidate key={JSON.stringify(values ?? {})} className="flex max-w-2xl flex-col gap-5">
      {errors.form && <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{errors.form}</p>}
      <div className="grid gap-5 sm:grid-cols-[160px_minmax(0,1fr)]">
        <div>
          <label htmlFor="key" className="mb-1.5 block text-sm font-medium">Key</label>
          <input {...a11y("key")} defaultValue={values?.key} maxLength={6} autoComplete="off" placeholder="TH" className={`${field} font-mono uppercase`} />
          {note("key", "Task codes start with it.")}
        </div>
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium">Name</label>
          <input {...a11y("name")} defaultValue={values?.name} maxLength={60} placeholder="TeamHub" className={field} />
          {note("name")}
        </div>
      </div>
      <div>
        <label htmlFor="description" className="mb-1.5 block text-sm font-medium">
          Description <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea {...a11y("description")} defaultValue={values?.description} rows={3} maxLength={500} placeholder="What the project is for." className={field} />
        {note("description")}
      </div>
      <fieldset aria-describedby={errors.repos ? "repos-error" : "repos-hint"} className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm font-medium">Repositories</legend>
        <p id="repos-hint" className="-mt-1 text-sm text-muted">
          Each application of the project: web, api, mobile… A task can change one or several; its owned paths start with the short name (api:src/**).
        </p>
        {repos.map((r, i) => (
          <div key={i} className="grid gap-2 rounded-2xl bg-surface-2 p-3 sm:grid-cols-[130px_minmax(0,1fr)_130px_auto]">
            <label className="block">
              <span className="mb-1 block text-xs text-muted">Short name</span>
              <input
                name="repoName"
                value={r.name}
                onChange={(e) => setRepo(i, { name: e.target.value.toLowerCase() })}
                maxLength={30}
                autoComplete="off"
                placeholder="web"
                aria-invalid={!!errors.repos}
                className={`${field} font-mono`}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-muted">Address</span>
              <input
                name="repoUrl"
                type="url"
                value={r.url}
                onChange={(e) => setRepo(i, { url: e.target.value })}
                onBlur={() => !r.name && r.url && setRepo(i, { name: repoNameFromUrl(r.url) })}
                placeholder="https://github.com/acme/teamhub-web"
                aria-invalid={!!errors.repos}
                className={field}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-muted">Default branch</span>
              <input name="repoBranch" value={r.defaultBranch} onChange={(e) => setRepo(i, { defaultBranch: e.target.value })} className={`${field} font-mono`} />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => setRepos((rs) => rs.filter((_, j) => j !== i))}
                disabled={repos.length === 1}
                aria-label={`Remove repository ${i + 1}`}
                className="grid size-12 place-items-center rounded-2xl text-ink-2 hover:bg-surface-3 hover:text-danger disabled:invisible"
              >
                <X className="size-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
        {errors.repos && (
          <p id="repos-error" className="text-sm text-danger">
            {errors.repos}
          </p>
        )}
        {repos.length < MAX_REPOS && (
          <button
            type="button"
            onClick={() => setRepos((rs) => [...rs, EMPTY])}
            className="flex h-10 w-fit items-center gap-1.5 rounded-full bg-surface-2 px-4 text-sm font-medium hover:bg-surface-3"
          >
            <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            Add repository
          </button>
        )}
      </fieldset>
      <div>
        <label htmlFor="ownerId" className="mb-1.5 block text-sm font-medium">
          Owner <span className="font-normal text-muted">(optional)</span>
        </label>
        <select {...a11y("ownerId")} defaultValue={values?.ownerId ?? ""} className={`${field} sm:max-w-sm`}>
          <option value="">Not decided yet</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        {note("ownerId", "The owner can assign the project's tasks and add helpers. You can set or change it later.")}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-fit items-center gap-2 rounded-full bg-inverse px-6 text-[15px] font-medium text-inverse-ink hover:opacity-90 disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="size-4" aria-hidden="true" />}
        {pending ? "Creating…" : "Create project"}
      </button>
    </form>
  );
}
