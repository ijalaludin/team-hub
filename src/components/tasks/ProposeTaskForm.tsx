"use client";

// Propose a task (developers) or create one (Team Lead). Validation runs on the server (services/tasks.ts);
// this form mirrors the important rules live: the code it will get, its status and branch, path overlaps.
// Only types come from the service module: a value import would pull mock data into the browser bundle.
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, FolderGit2, GitBranch, Info, Loader2 } from "lucide-react";
import { lookupMonday, proposeTask } from "@/app/(app)/tasks/new/actions";
import { TICKET, normaliseTicket, parseMondayUrl } from "@/lib/monday";
import { TYPE } from "@/components/tasks/TaskChips";
import { InfoTip } from "@/components/ui/InfoTip";
import { taskBranch } from "@/lib/branch";
import { normaliseScope } from "@/lib/repos";
import { PRIORITIES, STATUS_LABEL, TASK_TYPES, type TaskType } from "@/lib/types";
import type { MondayLookup } from "@/server/services/monday";
import type { ProposeField, ProposeFormData, ProposeResult, ProposeValues } from "@/server/services/tasks";

const PRIORITY_LABEL = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" } as const;
const FIELD_ORDER: ProposeField[] = ["mondayUrl", "ticket", "project", "title", "type", "repoIds", "scope", "dependsOn", "assigneeId", "priority", "dueDate"];

const field = "w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-danger";

export function ProposeTaskForm({ data, initialProject }: { data: ProposeFormData; initialProject?: string }) {
  const [state, action, pending] = useActionState<ProposeResult | null, FormData>(proposeTask, null);
  const errors = state && !state.ok ? state.errors : {};
  const [v, setV] = useState<ProposeValues>({
    project: initialProject ?? (data.projects.length === 1 ? data.projects[0].key : ""),
    title: "",
    type: "FEATURE",
    description: "",
    repoIds: [],
    scope: "",
    dependsOn: [],
    mondayUrl: "",
    ticket: "",
    assigneeId: "",
    priority: "MEDIUM",
    dueDate: "",
  });
  const set = <K extends keyof ProposeValues>(k: K, value: ProposeValues[K]) => setV((x) => ({ ...x, [k]: value }));

  const project = data.projects.find((p) => p.key === v.project);
  // Team Leads, and the owner of the chosen project, may assign and set priority and due date.
  const canAssign = data.canAssign || !!project?.canAssign;
  const assigned = canAssign && !!v.assigneeId;
  const code = project?.nextCode ?? "…";
  // One repository needs no choice; with several, the person ticks the ones the task changes.
  const repos = project?.repos ?? [];
  const chosen = repos.filter((r) => v.repoIds.includes(r.id)); // ticked, even when there is only one
  const lines = useMemo(() => [...new Set(v.scope.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))], [v.scope]);
  const paths = useMemo(() => normaliseScope(lines, chosen.map((r) => r.name)).paths, [lines, chosen]);
  const overlaps = project ? project.ownedPaths.filter((o) => paths.includes(o.path)) : [];
  const example = chosen[0]?.name ?? repos[0]?.name ?? "web";

  // A pasted monday.com link fills the title with the item's name. The title stays editable; a later link only
  // replaces it while it still holds the previous item's name (never what the person typed).
  const [lookup, setLookup] = useState<{ url: string; pending: boolean; result: MondayLookup | null } | null>(null);
  // The ticket number (AT-123456) is filled the same way.
  const autoTitle = useRef<string | null>(null);
  const autoTicket = useRef<string | null>(null);
  const titleRef = useRef(v.title);
  titleRef.current = v.title;
  const ticketRef = useRef(v.ticket);
  ticketRef.current = v.ticket;
  useEffect(() => {
    const link = parseMondayUrl(v.mondayUrl);
    if (!link) {
      setLookup(null);
      return;
    }
    let live = true;
    setLookup({ url: link.url, pending: true, result: null });
    const timer = setTimeout(async () => {
      const result = await lookupMonday(v.mondayUrl).catch(
        (): MondayLookup => ({ ok: false, reason: "unavailable", message: "Couldn't reach monday.com. Type the title yourself." }),
      );
      if (!live) return;
      setLookup({ url: link.url, pending: false, result });
      if (!result.ok) return;
      if (!titleRef.current.trim() || titleRef.current === autoTitle.current) {
        autoTitle.current = result.name;
        setV((x) => ({ ...x, title: result.name }));
      }
      if (!ticketRef.current.trim() || ticketRef.current === autoTicket.current) {
        autoTicket.current = result.ticket;
        setV((x) => ({ ...x, ticket: result.ticket }));
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [v.mondayUrl]);
  const fromMonday = !!autoTitle.current && v.title === autoTitle.current;
  const ticketFromMonday = !!autoTicket.current && v.ticket === autoTicket.current;
  // The branch is feature/<ticket number>, shown once the ticket looks right.
  const ticket = normaliseTicket(v.ticket);
  const branchPreview = TICKET.test(ticket) ? taskBranch({ ticket, code, type: v.type as TaskType, title: v.title }) : null;

  // After a failed submit, move focus to the first field with an error.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state || state.ok) return;
    const first = FIELD_ORDER.find((f) => state.errors[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
  }, [state]);

  const err = (f: ProposeField) =>
    errors[f] ? (
      <p id={`${f}-error`} className="mt-1.5 text-sm text-danger">
        {errors[f]}
      </p>
    ) : null;
  const a11y = (f: ProposeField) => ({ "data-field": f, "aria-invalid": !!errors[f], "aria-describedby": errors[f] ? `${f}-error` : undefined });

  return (
    <form ref={form} action={action} noValidate className="grid gap-6 xl:grid-cols-12">
      <div className="flex min-w-0 flex-col gap-6 xl:col-span-8">
        <section data-reveal className="flex flex-col gap-5 rounded-[28px] bg-surface p-5 sm:p-6">
          <h2 className="text-xl font-semibold tracking-tight">What is needed</h2>

          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
          <div>
            <span className="flex items-center gap-1.5">
              <label htmlFor="mondayUrl" className="text-sm font-medium">
                monday.com item
              </label>
              <InfoTip label="About the monday.com item">
                Paste the link to the task&apos;s item in monday.com. Required: every task starts from one. When monday.com is connected (Settings &gt;
                monday.com), the title and ticket number are filled in from the item.
              </InfoTip>
            </span>
            <input
              id="mondayUrl"
              name="mondayUrl"
              type="url"
              inputMode="url"
              autoFocus
              value={v.mondayUrl}
              onChange={(e) => set("mondayUrl", e.target.value)}
              placeholder="https://yourteam.monday.com/boards/…/pulses/…"
              className={`${field} mt-1.5`}
              {...a11y("mondayUrl")}
            />
            {err("mondayUrl")}
            {!errors.mondayUrl && lookup && (
              <p aria-live="polite" className="mt-1.5 flex items-start gap-1.5 text-sm">
                {lookup.pending ? (
                  <>
                    <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-muted" aria-hidden="true" />
                    <span className="text-muted">Reading the item from monday.com…</span>
                  </>
                ) : lookup.result?.ok ? (
                  <>
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" strokeWidth={2} aria-hidden="true" />
                    <span className="text-ink-2">
                      Item #{lookup.result.itemId}
                      {lookup.result.board && <> on {lookup.result.board}</>} · ticket from {lookup.result.ticketFrom}
                    </span>
                  </>
                ) : (
                  <>
                    <Info className="mt-0.5 size-4 shrink-0 text-warn" strokeWidth={2} aria-hidden="true" />
                    <span className="text-warn">{lookup.result?.message}</span>
                  </>
                )}
              </p>
            )}
          </div>

          <div>
            <span className="flex items-center gap-1.5">
              <label htmlFor="ticket" className="text-sm font-medium">
                Ticket no.
              </label>
              <InfoTip label="About the ticket number" align="end">
                {ticketFromMonday ? "Filled in from the monday.com item. " : "Like AT-123456. Filled in from the monday.com item when connected, otherwise type it. "}
                Required. The working branch is named after it: <code className="font-mono text-ink">feature/{v.ticket.trim() || "AT-123456"}</code>, the same in
                every repository.
              </InfoTip>
            </span>
            <input
              id="ticket"
              name="ticket"
              value={v.ticket}
              onChange={(e) => set("ticket", e.target.value.toUpperCase())}
              maxLength={26}
              autoComplete="off"
              spellCheck={false}
              placeholder="AT-123456"
              className={`${field} mt-1.5 font-mono`}
              {...a11y("ticket")}
            />
            {err("ticket")}
          </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium">Project</span>
              <select
                name="project"
                value={v.project}
                onChange={(e) => setV((x) => ({ ...x, project: e.target.value, dependsOn: [], repoIds: [] }))}
                className={`${field} mt-1.5`}
                {...a11y("project")}
              >
                <option value="" disabled>
                  Choose a project
                </option>
                {data.projects.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.key} · {p.name}
                  </option>
                ))}
              </select>
              {err("project")}
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-medium">
              Title {fromMonday && <span className="font-normal text-muted">(from monday.com, edit if needed)</span>}
            </span>
            <input
              name="title"
              value={v.title}
              onChange={(e) => set("title", e.target.value)}
              maxLength={data.limits.title[1]}
              placeholder={lookup?.pending ? "Reading from monday.com…" : "Filled from the monday.com item, or type one"}
              className={`${field} mt-1.5`}
              {...a11y("title")}
            />
            {err("title")}
          </label>

          <fieldset {...a11y("type")} tabIndex={-1} className="outline-none">
            <legend className="text-sm font-medium">Type</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {TASK_TYPES.map((t) => {
                const { label, icon: Icon } = TYPE[t];
                const on = v.type === t;
                return (
                  <label
                    key={t}
                    className={`flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-[15px] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${
                      on ? "border-ink bg-inverse text-inverse-ink" : "border-line hover:bg-surface-2"
                    }`}
                  >
                    <input type="radio" name="type" value={t} checked={on} onChange={() => set("type", t)} className="sr-only" />
                    <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    {label}
                  </label>
                );
              })}
            </div>
            {err("type")}
          </fieldset>
        </section>

        <section data-reveal className="flex flex-col gap-5 rounded-[28px] bg-surface p-5 sm:p-6">
          <h2 className="text-xl font-semibold tracking-tight">Boundaries</h2>

          <fieldset {...a11y("repoIds")} tabIndex={-1} className="outline-none">
            <legend className="text-sm font-medium">Repositories</legend>
            <span className="block text-xs text-muted">Tick every repository this task changes. The branch gets the same name in each.</span>
            {!project ? (
              <p className="mt-1.5 text-sm text-muted">Choose a project to see its repositories.</p>
            ) : (
              <div className="mt-1.5 flex flex-col gap-1 rounded-2xl border border-line p-1.5">
                {repos.map((r) => {
                  const on = v.repoIds.includes(r.id);
                  return (
                    <label key={r.id} className={`flex cursor-pointer items-center gap-3 rounded-xl p-2.5 text-sm ${on ? "bg-surface-2" : "hover:bg-surface-2"}`}>
                      <input
                        type="checkbox"
                        name="repoIds"
                        value={r.id}
                        checked={on}
                        onChange={(e) => set("repoIds", e.target.checked ? [...v.repoIds, r.id] : v.repoIds.filter((id) => id !== r.id))}
                        className="size-4 accent-[var(--forest-1)]"
                      />
                      <FolderGit2 className="size-4 shrink-0 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
                      <span className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-xs font-semibold">{r.name}</span>
                      <span className="min-w-0 flex-1 truncate text-ink-2">{r.label}</span>
                    </label>
                  );
                })}
              </div>
            )}
            {project && chosen.length > 0 && branchPreview && (
              <p className="mt-2 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-2">
                <GitBranch className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Branch in {chosen.map((r) => r.name).join(", ")}:
                <code className="truncate font-mono text-ink">{branchPreview}</code>
                {!assigned && <span className="text-muted">(created when the task is assigned)</span>}
              </p>
            )}
            {err("repoIds")}
          </fieldset>

          <div>
            <span className="flex items-center gap-1.5">
              <label htmlFor="scope" className="text-sm font-medium">
                Owned paths <span className="font-normal text-muted">(optional)</span>
              </label>
              <InfoTip label="About owned paths">
                One per line. The task may change only these; globs like <code className="font-mono text-ink">src/server/auth/**</code> are fine.
                {chosen.length > 1 && (
                  <>
                    {" "}Start each with its repository, like <code className="font-mono text-ink">{example}:src/**</code>.
                  </>
                )}
              </InfoTip>
            </span>
            <textarea
              id="scope"
              name="scope"
              value={v.scope}
              onChange={(e) => set("scope", e.target.value)}
              rows={4}
              spellCheck={false}
              placeholder={chosen.length > 1 ? chosen.map((r) => `${r.name}:src/features/export/**`).join("\n") : "src/features/export/**\nsrc/app/(app)/projects/[key]/export/route.ts"}
              className={`${field} mt-1.5 resize-y font-mono text-sm`}
              {...a11y("scope")}
            />
            {err("scope")}
            {overlaps.length > 0 && !errors.scope && (
              <p className={`mt-1.5 flex items-start gap-1.5 text-sm ${assigned ? "text-danger" : "text-warn"}`}>
                <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>
                  {overlaps.map((o) => `${o.path} is owned by ${o.code}`).join("; ")}.{" "}
                  {assigned ? "An assigned task can't share a path with another active task." : "Fine in the backlog; sort it out before assigning."}
                </span>
              </p>
            )}
          </div>

          <fieldset {...a11y("dependsOn")} tabIndex={-1} className="outline-none">
            <legend className="text-sm font-medium">Depends on <span className="font-normal text-muted">(optional)</span></legend>
            {!project ? (
              <p className="mt-1.5 text-sm text-muted">Choose a project to see its tasks.</p>
            ) : project.openTasks.length === 0 ? (
              <p className="mt-1.5 text-sm text-muted">No open tasks in {project.name}.</p>
            ) : (
              <div data-lenis-prevent className="mt-1.5 flex max-h-64 flex-col gap-1 overflow-y-auto rounded-2xl border border-line p-1.5">
                {project.openTasks.map((t) => {
                  const on = v.dependsOn.includes(t.code);
                  return (
                    <label key={t.code} className={`flex cursor-pointer items-center gap-3 rounded-xl p-2.5 text-sm ${on ? "bg-surface-2" : "hover:bg-surface-2"}`}>
                      <input
                        type="checkbox"
                        name="dependsOn"
                        value={t.code}
                        checked={on}
                        onChange={(e) => set("dependsOn", e.target.checked ? [...v.dependsOn, t.code] : v.dependsOn.filter((c) => c !== t.code))}
                        className="size-4 accent-[var(--forest-1)]"
                      />
                      <span className="font-semibold">{t.code}</span>
                      <span className="min-w-0 flex-1 truncate">{t.title}</span>
                      <span className="text-xs text-muted">{STATUS_LABEL[t.status]}</span>
                    </label>
                  );
                })}
              </div>
            )}
            {err("dependsOn")}
          </fieldset>
        </section>

        {canAssign && (
          <section data-reveal className="flex flex-col gap-5 rounded-[28px] bg-surface p-5 sm:p-6">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Assignment</h2>
              <p className="mt-1 text-sm text-muted">Team Lead or the project owner. Leave it unassigned to keep the task in the backlog.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <label className="block">
                <span className="text-sm font-medium">Assignee</span>
                <select name="assigneeId" value={v.assigneeId} onChange={(e) => set("assigneeId", e.target.value)} className={`${field} mt-1.5`} {...a11y("assigneeId")}>
                  <option value="">Unassigned</option>
                  {data.assignees.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                {err("assigneeId")}
              </label>
              <label className="block">
                <span className="text-sm font-medium">Priority</span>
                <select name="priority" value={v.priority} onChange={(e) => set("priority", e.target.value)} className={`${field} mt-1.5`} {...a11y("priority")}>
                  {[...PRIORITIES].reverse().map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABEL[p]}
                    </option>
                  ))}
                </select>
                {err("priority")}
              </label>
              <label className="block">
                <span className="text-sm font-medium">Due date <span className="font-normal text-muted">(optional)</span></span>
                <input
                  name="dueDate"
                  type="date"
                  min={data.today}
                  value={v.dueDate}
                  onChange={(e) => set("dueDate", e.target.value)}
                  className={`${field} mt-1.5`}
                  {...a11y("dueDate")}
                />
                {err("dueDate")}
              </label>
            </div>
          </section>
        )}
      </div>

      {/* Preview: what will be created */}
      <aside className="xl:col-span-4">
        <div data-reveal className="flex flex-col gap-4 rounded-[28px] bg-surface p-5 sm:p-6 xl:sticky xl:top-6">
          <h2 className="text-xl font-semibold tracking-tight">Preview</h2>
          <div className="rounded-[22px] bg-surface-2 p-4">
            <p className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md bg-inverse px-1.5 py-0.5 font-semibold text-inverse-ink">{code}</span>
              <span className="rounded-full bg-surface-3 px-2.5 py-0.5 font-medium">{assigned ? "Planned" : "Backlog"}</span>
              <span className="text-muted">{TYPE[v.type as TaskType]?.label}</span>
              {canAssign && <span className="text-muted">· {PRIORITY_LABEL[v.priority as keyof typeof PRIORITY_LABEL]}</span>}
            </p>
            <p className={`mt-3 text-[15px] font-semibold leading-snug ${v.title.trim() ? "" : "text-muted"}`}>{v.title.trim() || "Task title"}</p>
            <p className="mt-2 text-xs text-ink-2">
              {assigned ? `Assigned to ${data.assignees.find((u) => u.id === v.assigneeId)?.name}` : "Unassigned"}
              {chosen.length > 0 && ` · ${chosen.map((r) => r.name).join(", ")}`}
              {paths.length > 0 && ` · ${paths.length} owned ${paths.length === 1 ? "path" : "paths"}`}
              {v.dependsOn.length > 0 && ` · depends on ${v.dependsOn.join(", ")}`}
            </p>
            {assigned && project && v.title.trim() && (
              <p className="mt-3 flex min-w-0 items-center gap-1.5 font-mono text-xs text-ink-2">
                <GitBranch className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{branchPreview}</span>
              </p>
            )}
          </div>

          <ol className="flex flex-col gap-2 text-sm text-ink-2">
            {(assigned
              ? ["The assignee writes a plan and submits it.", "You approve it or ask for changes.", "Work starts on the branch above."]
              : canAssign
                ? ["It waits in the backlog.", "Assign it when someone can take it on."]
                : ["It lands in the backlog, unassigned.", "A Team Lead sets priority and assigns it."]
            ).map((s, i) => (
              <li key={s} className="flex gap-2.5">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface-3 text-[11px] font-semibold text-ink">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>

          <button
            type="submit"
            disabled={pending}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-semibold text-inverse-ink disabled:opacity-70"
          >
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {pending ? "Saving…" : canAssign ? "Create task" : "Propose task"}
            {!pending && <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />}
          </button>
          {state && !state.ok && (
            <p role="alert" className="text-sm text-danger">
              {Object.keys(state.errors).length === 1 ? "One field needs attention." : `${Object.keys(state.errors).length} fields need attention.`}
            </p>
          )}
          <p className="text-xs text-muted">Preview build: new tasks are kept in memory until the dev server restarts.</p>
        </div>
      </aside>
    </form>
  );
}
