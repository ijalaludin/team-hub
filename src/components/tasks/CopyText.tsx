"use client";

// A one-line value (branch name, git command) with a copy button.
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the text stays selectable.
    }
  }

  return (
    <span className="flex min-w-0 items-center gap-1 rounded-xl bg-surface-2 py-1 pl-3 pr-1">
      <code className="min-w-0 flex-1 select-all break-all font-mono text-xs">{text}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? `${label} copied` : `Copy ${label}`}
        title={copied ? "Copied" : `Copy ${label}`}
        className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-surface-3 hover:text-ink"
      >
        {copied ? <Check className="size-4 text-ok" strokeWidth={2.25} aria-hidden="true" /> : <Copy className="size-4" strokeWidth={1.75} aria-hidden="true" />}
      </button>
    </span>
  );
}
