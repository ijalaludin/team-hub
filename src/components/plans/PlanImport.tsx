"use client";

// Submitting a plan from the developer's own AI tool: copy the prompt, let the tool gather its planning files
// into the standard layout, paste its answer back. The server (importPlan in services/plans.ts)
// parses and checks the bundle; only types come from the service module.
import { useActionState, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ClipboardPaste, Copy, Loader2, Send } from "lucide-react";
import { submitPlan } from "@/app/(app)/tasks/[code]/actions";
import type { PlanImportResult } from "@/server/services/plans";

const TEXT = {
  steps: [
    ["Copy the plan prompt", "It tells your AI tool the standard plan layout."],
    ["Paste it into your AI tool", "In the chat where you planned the work. It gathers every planning file into one answer."],
    ["Paste its answer below", "TeamHub splits it into files and sends the plan to the Team Lead."],
  ],
  copy: "Copy plan prompt",
  submit: "Submit plan for review",
  failed: "The plan wasn't submitted.",
  first: "The Team Lead reviews it before work starts.",
  again: (v: number) => `Replaces version ${v} and sends it for review again.`,
} as const;

export function PlanImport({
  code,
  prompt,
  replacesVersion,
}: {
  code: string;
  prompt: string;
  replacesVersion: number | null;
}) {
  const text = TEXT;
  const [state, action, pending] = useActionState<PlanImportResult | null, FormData>(submitPlan.bind(null, code), null);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const [showPrompt, setShowPrompt] = useState(false);
  const errorsRef = useRef<HTMLDivElement>(null);
  const errors = state && !state.ok ? state.errors : [];

  useEffect(() => {
    if (state && !state.ok) errorsRef.current?.focus();
  }, [state]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopy("copied");
      window.setTimeout(() => setCopy("idle"), 2500);
    } catch {
      setCopy("failed");
      setShowPrompt(true);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <ol className="grid gap-3 sm:grid-cols-3">
        {text.steps.map(([title, text], i) => (
          <li key={title} className="flex gap-3 rounded-2xl bg-surface-2 p-3.5">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-inverse text-xs font-semibold text-inverse-ink">{i + 1}</span>
            <span className="min-w-0 text-sm">
              <span className="block font-medium">{title}</span>
              <span className="block text-ink-2">{text}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={copyPrompt}
          className="flex h-11 items-center gap-2 rounded-full bg-lime px-5 text-[15px] font-semibold text-lime-ink hover:opacity-90"
        >
          {copy === "copied" ? <Check className="size-4" strokeWidth={2.25} aria-hidden="true" /> : <Copy className="size-4" strokeWidth={2} aria-hidden="true" />}
          {copy === "copied" ? "Copied" : text.copy}
        </button>
        <button
          type="button"
          onClick={() => setShowPrompt((o) => !o)}
          aria-expanded={showPrompt}
          className="flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink"
        >
          {showPrompt ? "Hide prompt" : "Preview prompt"}
          <ChevronDown className={`size-4 transition-transform ${showPrompt ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        <span className="text-xs text-muted" aria-live="polite">
          {copy === "failed" ? "Could not reach the clipboard. Select the prompt below and copy it." : ""}
        </span>
      </div>
      {showPrompt && (
        <pre data-lenis-prevent tabIndex={0} aria-label={text.copy.replace("Copy ", "")} className="max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl bg-surface-2 p-4 font-mono text-xs leading-relaxed text-ink-2">
          {prompt}
        </pre>
      )}

      <form action={action} className="flex flex-col gap-3">
        <label htmlFor={`plan-bundle-${code}`} className="flex items-center gap-1.5 text-sm font-medium">
          <ClipboardPaste className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Your AI tool&apos;s answer
        </label>
        <textarea
          id={`plan-bundle-${code}`}
          name="bundle"
          rows={8}
          required
          spellCheck={false}
          defaultValue={state && !state.ok ? state.text : ""}
          key={state && !state.ok ? `failed-${state.text.length}` : "empty"}
          aria-invalid={errors.length > 0}
          aria-describedby={errors.length ? `plan-bundle-${code}-errors` : undefined}
          placeholder={"=== FILE: docs/plan/01-overview.md ===\n# …\n=== END FILE ==="}
          className="w-full rounded-2xl border border-line bg-surface px-4 py-3 font-mono text-xs leading-relaxed outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-danger"
        />
        {errors.length > 0 && (
          <div ref={errorsRef} tabIndex={-1} id={`plan-bundle-${code}-errors`} role="alert" className="rounded-2xl bg-danger-soft p-3.5 text-sm outline-none">
            <p className="font-semibold text-danger">{text.failed} Fix these and paste it again:</p>
            <ul className="mt-1.5 list-disc pl-5 text-ink-2">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="submit"
            disabled={pending}
            className="flex h-12 w-fit items-center gap-2 rounded-full bg-inverse px-6 text-[15px] font-medium text-inverse-ink hover:opacity-90 disabled:opacity-60"
          >
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
            {pending ? "Saving…" : text.submit}
          </button>
          <span className="text-sm text-muted">
            {replacesVersion ? text.again(replacesVersion) : text.first}
          </span>
        </div>
      </form>
    </div>
  );
}
