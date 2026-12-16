// Auth.js with email + password against the users table (mock/users.json for now).
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { findUserByEmail } from "@/server/data/mock";
import { authConfig } from "./config";

// Compared against when the email is unknown, so response time doesn't reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString("hex"), 10);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(raw) {
        const email = String(raw?.email ?? "").trim().toLowerCase();
        const password = String(raw?.password ?? "");
        if (!email || !password || password.length > 200) return null;
        const user = findUserByEmail(email);
        const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !ok || !user.isActive) return null;
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
});
