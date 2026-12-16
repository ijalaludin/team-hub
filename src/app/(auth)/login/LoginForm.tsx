"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { login, type LoginState } from "./actions";

const field =
  "mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface px-4 text-[15px] outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-danger";

export function LoginForm({ callbackUrl, demo }: { callbackUrl: string; demo: { password: string; accounts: { email: string; name: string; role: string }[] } | null }) {
  const [state, action, pending] = useActionState<LoginState | null, FormData>(login, null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const invalid = !!state?.error;

  return (
    <div className="flex flex-col gap-6">
      <form action={action} noValidate className="flex flex-col gap-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <label className="block">
          <span className="text-sm font-medium">Email</span>
          <input
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={invalid}
            aria-describedby={invalid ? "login-error" : undefined}
            className={field}
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Password</span>
          <span className="relative block">
            <input
              name="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={invalid}
              aria-describedby={invalid ? "login-error" : undefined}
              className={`${field} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
              className="absolute right-1.5 top-1/2 mt-[3px] grid size-9 -translate-y-1/2 place-items-center rounded-xl text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              {show ? <EyeOff className="size-[18px]" strokeWidth={1.75} aria-hidden="true" /> : <Eye className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
            </button>
          </span>
        </label>
        {state?.error && (
          <p id="login-error" role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="mt-1 flex h-12 items-center justify-center gap-2 rounded-full bg-inverse px-5 text-[15px] font-semibold text-inverse-ink disabled:opacity-70"
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Signing in…" : "Sign in"}
          {!pending && <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />}
        </button>
      </form>

      {demo && (
        <section aria-label="Demo accounts" className="rounded-[22px] border border-dashed border-line p-4">
          <h2 className="text-sm font-semibold">Demo accounts</h2>
          <p className="mt-0.5 text-xs text-muted">
            Development only. Every account uses the password <code className="font-mono text-ink-2">{demo.password}</code>.
          </p>
          <ul className="mt-3 flex flex-col gap-1">
            {demo.accounts.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(a.email);
                    setPassword(demo.password);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm hover:bg-surface-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{a.name}</span>
                    <span className="block truncate text-xs text-muted">{a.email}</span>
                  </span>
                  <span className="text-xs text-ink-2">{a.role}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
