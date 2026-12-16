"use client";

// Settings > monday.com: the prefix of ticket numbers (AT in AT-123456). Team Leads; checked on the server.
import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { ticketPrefixAction } from "@/app/(app)/settings/monday/actions";

export function TicketPrefixForm({ prefix }: { prefix: string }) {
  const [state, run, pending] = useActionState<{ ok: boolean; message: string } | null, FormData>(ticketPrefixAction, null);
  const [value, setValue] = useState(prefix);
  return (
    <form action={run} className="flex flex-col gap-1.5">
      <label htmlFor="ticket-prefix" className="text-sm font-medium">
        Ticket prefix
      </label>
      <div className="flex gap-2">
        <input
          id="ticket-prefix"
          name="prefix"
          value={value}
          onChange={(e) => setValue(e.target.value.toUpperCase())}
          maxLength={10}
          autoComplete="off"
          className="h-11 w-32 rounded-2xl border border-line bg-surface px-4 font-mono text-[15px] outline-none focus:border-ink"
        />
        <button
          type="submit"
          disabled={pending || value === prefix}
          className="flex h-11 items-center gap-1.5 rounded-full bg-inverse px-5 text-sm font-medium text-inverse-ink hover:opacity-90 disabled:opacity-40"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Save
        </button>
      </div>
      <p aria-live="polite" className={`text-xs ${state?.ok ? "text-ok" : "text-danger"}`}>
        {state?.message ?? <span className="text-muted">Ticket numbers look like {value || "AT"}-123456.</span>}
      </p>
    </form>
  );
}
