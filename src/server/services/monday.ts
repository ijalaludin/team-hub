// monday.com (BLUEPRINT §5 "New task", Settings > monday.com): a new task starts from its monday.com item link, and its
// title is the item's name, read through monday.com's GraphQL API. The API token comes from Settings (saved by a Team
// Lead, in memory until the server restarts) or else MONDAY_API_TOKEN in .env.local. It never leaves the server: views
// get only its last four characters. The fetch is injectable, so calls can be exercised with a stub.
import { DEFAULT_TICKET_PREFIX, TICKET_PREFIX, parseMondayUrl, pickTicket } from "@/lib/monday";
import { getMondaySetting, getUser, setMondaySetting } from "@/server/data/mock";
import type { User } from "@/lib/types";

export type MondayLookup =
  | { ok: true; url: string; itemId: string; name: string; board: string | null; ticket: string; ticketFrom: string }
  | { ok: false; reason: "invalid" | "not-configured" | "not-found" | "unavailable"; message: string };

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

const API = "https://api.monday.com/v2";
const QUERY = "query ($ids: [ID!]) { items (ids: $ids) { id name board { name } column_values { type text column { title } } } }";
const cache = new Map<string, { at: number; value: MondayLookup }>();
const CACHE_MS = 5 * 60_000;

/** Ticket numbers are PREFIX-<number>: saved in Settings, else MONDAY_TICKET_PREFIX, else AT. */
export function currentTicketPrefix(): string {
  const p = (getMondaySetting()?.ticketPrefix || process.env.MONDAY_TICKET_PREFIX || "").trim().toUpperCase();
  return TICKET_PREFIX.test(p) ? p : DEFAULT_TICKET_PREFIX;
}

/** Set the ticket prefix (Team Leads). */
export function saveTicketPrefix(user: User, raw: string): { ok: boolean; message: string } {
  if (user.role !== "TEAM_LEAD") return leadsOnly;
  const prefix = raw.trim().toUpperCase();
  if (!TICKET_PREFIX.test(prefix)) return { ok: false, message: "Use 1 to 10 capital letters or digits, starting with a letter, like AT." };
  const saved = getMondaySetting();
  setMondaySetting({ ...(saved ?? { token: "", savedById: user.id, savedAt: "" }), ticketPrefix: prefix });
  cache.clear();
  return { ok: true, message: `Ticket numbers now look like ${prefix}-123456.` };
}

/** The token in use: the one saved in Settings, else the env variable. */
export function currentMondayToken(): string | undefined {
  return getMondaySetting()?.token || process.env.MONDAY_API_TOKEN || undefined;
}

/**
 * Look the item up. Never throws: every failure comes back as a reason and a sentence for the form.
 * @param token defaults to the token in use (currentMondayToken)
 */
export async function lookupMondayItem(
  raw: string,
  {
    token = currentMondayToken(),
    fetcher = fetch as unknown as Fetch,
    now = Date.now(),
    fresh = false,
    ticketPrefix = currentTicketPrefix(),
  }: { token?: string; fetcher?: Fetch; now?: number; fresh?: boolean; ticketPrefix?: string } = {},
): Promise<MondayLookup> {
  const link = parseMondayUrl(raw);
  if (!link) {
    return { ok: false, reason: "invalid", message: "Paste the item's link, like https://yourteam.monday.com/boards/123/pulses/456." };
  }
  if (!token) {
    return { ok: false, reason: "not-configured", message: "monday.com isn't connected yet (Settings > monday.com), so type the title yourself." };
  }
  const hit = cache.get(link.itemId);
  if (hit && !fresh && now - hit.at < CACHE_MS) return hit.value;

  let value: MondayLookup;
  try {
    const res = await fetcher(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token, "API-Version": "2024-10" },
      body: JSON.stringify({ query: QUERY, variables: { ids: [link.itemId] } }),
      signal: AbortSignal.timeout(6000),
    });
    const body = (await res.json().catch(() => null)) as {
      data?: {
        items?: { id: string; name: string; board?: { name?: string } | null; column_values?: { type?: string; text?: string | null; column?: { title?: string } | null }[] }[];
      };
      errors?: unknown[];
    } | null;
    const item = body?.data?.items?.[0];
    if (res.status === 401 || res.status === 403) {
      value = { ok: false, reason: "unavailable", message: "monday.com refused the API token. Type the title yourself, and ask a Team Lead to check Settings > monday.com." };
    } else if (!res.ok || body?.errors?.length) {
      value = { ok: false, reason: "unavailable", message: "monday.com didn't answer properly. Type the title yourself or try again." };
    } else if (!item?.name?.trim()) {
      value = { ok: false, reason: "not-found", message: "No monday.com item with this link, or the API token can't see its board." };
    } else {
      const columns = (item.column_values ?? []).map((c) => ({ type: c.type ?? "", text: c.text ?? null, title: c.column?.title ?? "a column" }));
      const { ticket, from } = pickTicket(link.itemId, columns, ticketPrefix);
      value = { ok: true, url: link.url, itemId: link.itemId, name: item.name.trim().replace(/\s+/g, " "), board: item.board?.name ?? null, ticket, ticketFrom: from };
    }
  } catch {
    return { ok: false, reason: "unavailable", message: "Couldn't reach monday.com. Type the title yourself or try again." };
  }
  // Remember answers (not network failures) for a few minutes: the form asks on every paste.
  if (!fresh && (value.ok || value.reason === "not-found")) cache.set(link.itemId, { at: now, value });
  return value;
}

// ---------- Settings > monday.com ----------

export interface MondayStatus {
  source: "settings" | "env" | null; // where the token in use comes from
  hint: string | null; // "…a1b2": the last four characters, never more
  savedBy: string | null;
  savedAt: string | null; // ISO
  envAlsoSet: boolean; // MONDAY_API_TOKEN exists (used if the saved token is removed)
  ticketPrefix: string; // ticket numbers look like PREFIX-123456
}

const hintOf = (token: string) => `…${token.slice(-4)}`;

export function getMondayStatus(): MondayStatus {
  const saved = getMondaySetting();
  const savedToken = saved?.token ? saved : null; // a prefix can be saved without a token
  const env = process.env.MONDAY_API_TOKEN || "";
  const token = savedToken?.token || env;
  return {
    source: savedToken ? "settings" : env ? "env" : null,
    hint: token ? hintOf(token) : null,
    savedBy: savedToken ? (getUser(savedToken.savedById)?.name ?? "Unknown") : null,
    savedAt: savedToken?.savedAt ?? null,
    envAlsoSet: !!env,
    ticketPrefix: currentTicketPrefix(),
  };
}

export type MondayTest =
  | { ok: true; user: string; email: string | null; account: string | null; item: { name: string; board: string | null; ticket: string; ticketFrom: string } | null; itemProblem: string | null }
  | { ok: false; message: string };

const ME = "query { me { name email } account { name } }";

/**
 * Ask monday.com who the token belongs to, and optionally read one item to prove the token can see its board.
 * Never throws.
 */
export async function testMondayToken(
  token: string | undefined,
  itemUrl = "",
  { fetcher = fetch as unknown as Fetch }: { fetcher?: Fetch } = {},
): Promise<MondayTest> {
  if (!token) return { ok: false, message: "No token yet: paste one first." };
  if (itemUrl && !parseMondayUrl(itemUrl)) return { ok: false, message: "That item link doesn't look right. It looks like https://yourteam.monday.com/boards/123/pulses/456." };
  try {
    const res = await fetcher(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token, "API-Version": "2024-10" },
      body: JSON.stringify({ query: ME }),
      signal: AbortSignal.timeout(6000),
    });
    const body = (await res.json().catch(() => null)) as {
      data?: { me?: { name?: string; email?: string } | null; account?: { name?: string } | null };
      errors?: unknown[];
    } | null;
    if (res.status === 401 || res.status === 403) return { ok: false, message: "monday.com refused this token. Copy it again from monday.com (it may have been regenerated)." };
    if (!res.ok || body?.errors?.length || !body?.data?.me?.name) return { ok: false, message: `monday.com didn't accept the request (HTTP ${res.status}). Check the token and try again.` };

    let item: { name: string; board: string | null; ticket: string; ticketFrom: string } | null = null;
    let itemProblem: string | null = null;
    if (itemUrl) {
      const found = await lookupMondayItem(itemUrl, { token, fetcher, fresh: true }); // a test with this token, not a cached answer
      if (found.ok) item = { name: found.name, board: found.board, ticket: found.ticket, ticketFrom: found.ticketFrom };
      else itemProblem = found.message;
    }
    return { ok: true, user: body.data.me.name, email: body.data.me.email ?? null, account: body.data.account?.name ?? null, item, itemProblem };
  } catch {
    return { ok: false, message: "Couldn't reach monday.com from the server. Check the internet connection or a proxy, then try again." };
  }
}

const leadsOnly = { ok: false as const, message: "Only a Team Lead can change the monday.com connection." };

/** Test a new token and save it only if monday.com accepts it (Team Leads). */
export async function saveMondayToken(user: User, rawToken: string, itemUrl: string, now = new Date()): Promise<MondayTest> {
  if (user.role !== "TEAM_LEAD") return leadsOnly;
  const token = rawToken.trim();
  if (!token) return { ok: false, message: "Paste the token from monday.com first." };
  if (token.length > 2000 || /\s/.test(token)) return { ok: false, message: "That doesn't look like a monday.com token: it has spaces or is far too long." };
  const result = await testMondayToken(token, itemUrl);
  if (result.ok) {
    setMondaySetting({ ...getMondaySetting(), token, savedById: user.id, savedAt: now.toISOString().replace(/\.\d{3}Z$/, "Z") });
    cache.clear();
  }
  return result;
}

/** Test the token in use (Team Leads). */
export async function testCurrentMondayToken(user: User, itemUrl: string): Promise<MondayTest> {
  if (user.role !== "TEAM_LEAD") return leadsOnly;
  return testMondayToken(currentMondayToken(), itemUrl);
}

/** Forget the saved token; MONDAY_API_TOKEN (if set) takes over (Team Leads). */
export function removeMondayToken(user: User): { ok: boolean; message: string } {
  if (user.role !== "TEAM_LEAD") return leadsOnly;
  const saved = getMondaySetting();
  if (!saved?.token) return { ok: false, message: "No token is saved in Settings." };
  setMondaySetting(saved.ticketPrefix ? { ...saved, token: "", savedAt: "" } : null);
  cache.clear();
  return { ok: true, message: process.env.MONDAY_API_TOKEN ? "Removed. The token from .env.local is used again." : "Removed. monday.com is disconnected." };
}
