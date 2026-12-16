// Sends signed-out visitors to /login (see authorized() in src/server/auth/config.ts).
import NextAuth from "next-auth";
import { authConfig } from "@/server/auth/config";

export default NextAuth(authConfig).auth;

export const config = {
  // Everything except Auth.js's own routes, Next internals and public files.
  matcher: ["/((?!api/auth|_next/static|_next/image|cards/|brand/|icon\\.png|favicon\\.ico).*)"],
};
