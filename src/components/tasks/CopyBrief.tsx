"use client";

// "Copy for AI": copies the task brief (markdown) for the developer to paste into their own AI tool,
// with a preview of exactly what gets copied.
import { useState } from "react";
import { Bot, Check, ChevronDown, Copy } from "lucide-react";

export function CopyBrief({ brief }: { brief: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [open, setOpen] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(brief);
      setState("copied");
      window.setTimeout(() => setState("idle"), 2500);
    } catch {
      setState("failed"); // e.g. clipboard blocked: the preview below lets the user copy by hand; stays until the next try
      setOpen(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={copy}
        className="flex h-12 items-center justify-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-semibold text-inverse-ink"
      >
        {state === "copied" ? <Check className="size-4" strokeWidth={2.25} aria-hidden="true" /> : <Copy className="size-4" strokeWidth={2} aria-hidden="true" />}
        {state === "copied" ? "Copied" : "Copy for AI"}
      </button>
      <p className="text-xs text-muted" aria-live="polite">
        {state === "failed"
          ? "Could not reach the clipboard. Select the brief below and copy it."
          : "Markdown brief with the plan, owned paths, rules and how to post progress."}
      </p>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-1.5 self-start text-sm font-medium text-ink-2 hover:text-ink"
      >
        <Bot className="size-4" strokeWidth={1.75} aria-hidden="true" />
        {open ? "Hide brief" : "Preview brief"}
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <pre
          data-lenis-prevent
          tabIndex={0}
          aria-label="Task brief"
          className="max-h-96 overflow-auto whitespace-pre-wrap rounded-2xl bg-surface-2 p-4 font-mono text-xs leading-relaxed text-ink-2"
        >
          {brief}
        </pre>
      )}
    </div>
  );
}
