// Personal API tokens (BLUEPRINT §7 /tokens, module: ai-integration). Views never carry tokenHash.
// Creating and revoking need a writable store: a new token is shown once, then only its prefix.
import { listTokensForUser } from "@/server/data/mock";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmt = (iso: string) => dayFormat.format(new Date(iso));

export type TokenState = "ACTIVE" | "EXPIRING" | "EXPIRED" | "REVOKED";

export interface TokenView {
  id: string;
  name: string;
  prefix: string;
  state: TokenState;
  createdLabel: string;
  lastUsedLabel: string; // "8 Dec 2026" or "Never"
  expiresLabel: string; // "1 Mar 2027", "No expiry"
  endedLabel: string | null; // when it was revoked or expired
}

/** A token expiring within this many days is flagged. */
export const EXPIRY_WARNING_DAYS = 30;

export function listMyTokens(userId: string, now = new Date()): TokenView[] {
  return listTokensForUser(userId)
    .map<TokenView>((k) => {
      const expired = k.expiresAt !== null && Date.parse(k.expiresAt) <= now.getTime();
      const soon = k.expiresAt !== null && !expired && Date.parse(k.expiresAt) - now.getTime() < EXPIRY_WARNING_DAYS * 86_400_000;
      const state: TokenState = k.revokedAt ? "REVOKED" : expired ? "EXPIRED" : soon ? "EXPIRING" : "ACTIVE";
      return {
        id: k.id,
        name: k.name,
        prefix: k.prefix,
        state,
        createdLabel: fmt(k.createdAt),
        lastUsedLabel: k.lastUsedAt ? fmt(k.lastUsedAt) : "Never",
        expiresLabel: k.expiresAt ? fmt(k.expiresAt) : "No expiry",
        endedLabel: k.revokedAt ? fmt(k.revokedAt) : expired && k.expiresAt ? fmt(k.expiresAt) : null,
      };
    })
    .sort((a, b) => Number(a.state === "REVOKED" || a.state === "EXPIRED") - Number(b.state === "REVOKED" || b.state === "EXPIRED"));
}
