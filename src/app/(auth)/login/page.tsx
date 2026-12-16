import Image from "next/image";
import { redirect } from "next/navigation";
import { findSessionUser } from "@/server/auth/session";
import { getDemoAccounts } from "@/server/services/demo";
import { safeCallbackUrl } from "./callback";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · TeamHub" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const callbackUrl = safeCallbackUrl((await searchParams).callbackUrl);
  if (await findSessionUser()) redirect(callbackUrl);

  const demo = getDemoAccounts(); // null outside development

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-md rounded-[36px] bg-canvas p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <Image src="/brand/logo-96.png" alt="" width={44} height={44} priority className="size-11" />
          <span className="text-[17px] font-semibold tracking-tight">TeamHub</span>
        </div>
        <h1 className="mt-8 text-[28px] font-semibold leading-tight tracking-tight">Sign in</h1>
        <p className="mt-1 text-[15px] text-ink-2">Tasks, plans and progress for your team.</p>
        <div className="mt-6">
          <LoginForm callbackUrl={callbackUrl} demo={demo} />
        </div>
        <p className="mt-6 text-xs text-muted">No account? Ask your Team Lead to invite you.</p>
      </div>
    </main>
  );
}
