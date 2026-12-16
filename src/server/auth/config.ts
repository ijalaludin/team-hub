// Edge-safe Auth.js settings (BLUEPRINT §2: Auth.js v5, JWT session cookie). The middleware uses only this file:
// it must not import bcrypt or the data module. Providers are added in ./index.ts.
import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 }, // a working day
  providers: [],
  callbacks: {
    // Middleware gate: signed-out visitors go to /login?callbackUrl=… . The login page itself handles
    // already-signed-in visitors, so a stale cookie (e.g. a deactivated user) can't cause a redirect loop.
    authorized({ auth, request }) {
      return request.nextUrl.pathname === "/login" || !!auth?.user;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub; // user id; everything else is re-read per request
      return session;
    },
  },
} satisfies NextAuthConfig;
