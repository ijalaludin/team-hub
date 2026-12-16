"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/server/auth";
import { safeCallbackUrl } from "./callback";

export interface LoginState {
  error: string;
  email: string;
}

export async function login(_prev: LoginState | null, form: FormData): Promise<LoginState | null> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };
  try {
    // On success this throws Next's redirect, which must propagate.
    await signIn("credentials", { email, password, redirectTo: safeCallbackUrl(form.get("callbackUrl")) });
    return null;
  } catch (e) {
    if (e instanceof AuthError) {
      // One message for every failure, so the form doesn't reveal which emails have accounts.
      return { error: "That email and password don't match an active account.", email };
    }
    throw e;
  }
}
