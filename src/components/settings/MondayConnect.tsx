"use client";

// Settings > monday.com (Team Leads): paste a token, save it after monday.com accepts it, test the connection,
// remove it. The token field is a password field and the server never sends the token back.
import { useActionState, useState } from "react";
import { CheckCircle2, Loader2, PlugZap, Trash2, XCircle } from "lucide-react";
import { mondayAction, type MondayActionResult } from "@/app/(app)/settings/monday/actions";
import type { MondayStatus } from "@/server/services/monday";

const field = "w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] outline-none placeholder:text-muted focus:border-ink";

export function MondayConnect({ status }: { status: MondayStatus }) {
  const [state, run, pending] = useActionState<MondayActionResult | null, FormData>(mondayAction, null);
  const [itemUrl, setItemUrl] = useState(""); // kept after a submit; the token field is not
  const [intent, setIntent] = useState<MondayActionResult["intent"] | null>(null);
  const busy = (i: MondayActionResult["intent"]) => pending && intent === i;
  const r = state?.result;

  return (
    <form action={run} onSubmit={(e) => setIntent(((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value as MondayActionResult["intent"])} className="flex flex-col gap-4">
      <label className="block">
        <span className="text-sm font-medium">{status.source ? "Replace the token" : "API token"}</span>
        <input
          name="token"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={status.hint ? `Token in use ends in ${status.hint}` : "Paste the token from monday.com"}
          className={`${field} mt-1.5 font-mono`}
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium">
          Item to check <span className="font-normal text-muted">(optional)</span>
        </span>
        <span className="block text-xs text-muted">A link to one item on a board your tasks come from, to prove the token can read it.</span>
        <input
          name="itemUrl"
          type="url"
          value={itemUrl}
          onChange={(e) => setItemUrl(e.target.value)}
          placeholder="https://yourteam.monday.com/boards/…/pulses/…"
          className={`${field} mt-1.5`}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="intent"
          value="save"
          disabled={pending}
          className="flex h-11 items-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-medium text-inverse-ink hover:opacity-90 disabled:opacity-60"
        >
          {busy("save") ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <PlugZap className="size-4" strokeWidth={1.75} aria-hidden="true" />}
          Save and test
        </button>
        {status.source && (
          <button
            type="submit"
            name="intent"
            value="test"
            disabled={pending}
            className="flex h-11 items-center gap-2 rounded-full bg-surface-2 px-5 text-[15px] font-medium hover:bg-surface-3 disabled:opacity-60"
          >
            {busy("test") && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Test connection
          </button>
        )}
        {status.source === "settings" && (
          <button
            type="submit"
            name="intent"
            value="remove"
            disabled={pending}
            className="flex h-11 items-center gap-2 rounded-full px-4 text-[15px] text-ink-2 hover:bg-danger-soft hover:text-danger disabled:opacity-60"
          >
            {busy("remove") ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" strokeWidth={1.75} aria-hidden="true" />}
            Remove saved token
          </button>
        )}
      </div>

      <div aria-live="polite">
        {r && !pending && (
          <div className={`rounded-2xl p-4 text-sm ${r.ok ? "bg-ok-soft" : "bg-danger-soft"}`}>
            {"user" in r && r.ok ? (
              <>
                <p className="flex items-start gap-2 font-medium text-ok">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  {state?.intent === "save" ? "Saved. " : ""}Connected as {r.user}
                  {r.email ? ` (${r.email})` : ""}
                  {r.account ? ` on ${r.account}` : ""}.
                </p>
                {r.item && (
                  <p className="mt-2 text-ink-2">
                    Read the item: <span className="font-medium text-ink">{r.item.name}</span>
                    {r.item.board && <> on {r.item.board}</>}. Ticket <span className="font-mono font-semibold text-ink">{r.item.ticket}</span> (from {r.item.ticketFrom}).
                  </p>
                )}
                {r.itemProblem && <p className="mt-2 text-warn">The token works, but the item check failed: {r.itemProblem}</p>}
              </>
            ) : (
              <p className={`flex items-start gap-2 ${r.ok ? "text-ok" : "text-danger"}`}>
                {r.ok ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <XCircle className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                )}
                <span>
                  {"message" in r ? r.message : ""}
                  {!r.ok && state?.intent === "save" && " Nothing was saved."}
                </span>
              </p>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
