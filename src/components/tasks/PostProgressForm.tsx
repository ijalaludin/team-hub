"use client";

// Post a progress report on a task (its assignee or a Team Lead). Validation runs on the server
// (postProgress in services/progress.ts); this form mirrors the rules that change what you must fill in.
// Only types come from the service module: a value import would pull mock data into the browser bundle.
import { useActionState, useEffect, useRef, useState } from "react";
import { Gift, Loader2, Send } from "lucide-react";
import { postReport } from "@/app/(app)/tasks/[code]/actions";
import { STATUS_LABEL, TASK_STATUSES, type TaskStatus } from "@/lib/types";
import type { ReportContext, ReportField, ReportResult, ReportValues } from "@/server/services/progress";

const LIMIT = 2000; // REPORT_LIMIT in services/progress.ts
const ORDER: ReportField[] = ["status", "percent", "completedWork", "pendingWork", "blockers", "filesModified", "testResults"];
const field =
  "w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-danger";

export function PostProgressForm({ code, ctx }: { code: string; ctx: ReportContext }) {
  const [state, action, pending] = useActionState<ReportResult | null, FormData>(postReport.bind(null, code), null);
  const errors = state && !state.ok ? state.errors : {};
  const [v, setV] = useState<ReportValues>({
    status: ctx.status,
    percent: String(ctx.percent),
    completedWork: "",
    pendingWork: "",
    blockers: "",
    filesModified: "",
    testResults: "",
  });
  const set = (k: ReportField, value: string) => setV((x) => ({ ...x, [k]: value }));
  const status = v.status as TaskStatus;
  const done = status === "DONE";

  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state || state.ok) return;
    const first = ORDER.find((f) => state.errors[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [state]);

  const a11y = (f: ReportField) => ({
    name: f,
    id: `report-${f}`,
    value: f === "percent" && done ? "100" : v[f],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(f, e.target.value),
    "aria-invalid": !!errors[f],
    "aria-describedby": errors[f] ? `report-${f}-error` : undefined,
  });
  const err = (f: ReportField) =>
    errors[f] ? (
      <p id={`report-${f}-error`} className="mt-1.5 text-sm text-danger">
        {errors[f]}
      </p>
    ) : null;
  const label = (f: ReportField, text: string, optional = false) => (
    <label htmlFor={`report-${f}`} className="mb-1.5 block text-sm font-medium">
      {text} {optional && <span className="font-normal text-muted">(optional)</span>}
    </label>
  );

  return (
    <form ref={form} action={action} noValidate className="flex flex-col gap-4">
      {errors.form && <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{errors.form}</p>}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
        <div>
          {label("status", "Status after this report")}
          <select {...a11y("status")} className={field}>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s} disabled={!ctx.assigned && s !== "BACKLOG"}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          {err("status")}
        </div>
        <div>
          {label("percent", "Complete %")}
          <input {...a11y("percent")} type="number" min={0} max={100} step={5} inputMode="numeric" readOnly={done} className={`${field} tabular-nums`} />
          {err("percent")}
        </div>
      </div>

      <div>
        {label("completedWork", "What got done")}
        <textarea {...a11y("completedWork")} rows={3} maxLength={LIMIT} placeholder="Since the last report." className={field} />
        {err("completedWork")}
      </div>
      <div>
        {label("pendingWork", "What is left", done)}
        <textarea {...a11y("pendingWork")} rows={2} maxLength={LIMIT} placeholder={done ? "Nothing, if it's finished." : "The next steps."} className={field} />
        {err("pendingWork")}
      </div>
      {(status === "BLOCKED" || v.blockers) && (
        <div>
          {label("blockers", "What is blocking it", status !== "BLOCKED")}
          <textarea {...a11y("blockers")} rows={2} maxLength={LIMIT} placeholder="Who or what is needed to move on." className={field} />
          {err("blockers")}
        </div>
      )}
      <details className="group rounded-2xl bg-surface-2 px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium text-ink-2 hover:text-ink">Files and tests (optional)</summary>
        <div className="mt-3 flex flex-col gap-4">
          <div>
            {label("filesModified", "Files changed")}
            <textarea {...a11y("filesModified")} rows={2} maxLength={LIMIT} placeholder="src/server/services/progress.ts, …" className={`${field} font-mono text-sm`} />
            {err("filesModified")}
          </div>
          <div>
            {label("testResults", "Test results")}
            <textarea {...a11y("testResults")} rows={2} maxLength={LIMIT} placeholder="npm run typecheck: passed" className={field} />
            {err("testResults")}
          </div>
        </div>
      </details>

      {done && ctx.chestHint && (
        <p className="flex items-center gap-2 rounded-2xl bg-lime/40 px-4 py-3 text-sm">
          <Gift className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>
            Finishing this task gives {ctx.chestHint.recipient} a <span className="font-semibold">{ctx.chestHint.label}</span> with{" "}
            {ctx.chestHint.cards === 1 ? "1 card" : `${ctx.chestHint.cards} cards`}.
          </span>
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-fit items-center gap-2 rounded-full bg-inverse px-6 text-[15px] font-medium text-inverse-ink hover:opacity-90 disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
        {pending ? "Posting…" : "Post progress"}
      </button>
    </form>
  );
}
