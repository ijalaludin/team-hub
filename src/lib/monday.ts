// monday.com item links: shared by the server (lookup, validation) and the propose form.

/** https://team.monday.com/boards/1/pulses/2, also with /views/3 before /pulses, a query string or a hash. */
const ITEM_URL = /^https:\/\/([a-z0-9-]+)\.monday\.com\/boards\/(\d+)(?:\/views\/\d+)?\/pulses\/(\d+)\/?(?:[?#].*)?$/;

export interface MondayLink {
  url: string; // canonical: https://team.monday.com/boards/1/pulses/2
  boardId: string;
  itemId: string;
}

/** Read an item link; null when it isn't one. */
export function parseMondayUrl(raw: string): MondayLink | null {
  const m = ITEM_URL.exec(raw.trim());
  if (!m) return null;
  return { url: `https://${m[1]}.monday.com/boards/${m[2]}/pulses/${m[3]}`, boardId: m[2], itemId: m[3] };
}

/** A ticket number: prefix, dash, digits, like AT-123456. Branch names start from it. */
export const TICKET = /^[A-Z][A-Z0-9]{0,9}-\d{1,15}$/;
export const TICKET_PREFIX = /^[A-Z][A-Z0-9]{0,9}$/;
export const DEFAULT_TICKET_PREFIX = "AT";

export const normaliseTicket = (raw: string) => raw.trim().toUpperCase().replace(/\s+/g, "");

export interface TicketColumn {
  type: string;
  text: string | null;
  title: string;
}

/**
 * The item's ticket number: a column already written PREFIX-123, else an Item ID / auto-number column's number
 * with the prefix, else the item's own ID with the prefix.
 */
export function pickTicket(itemId: string, columns: TicketColumn[], prefix: string): { ticket: string; from: string } {
  const written = new RegExp(`^${prefix}-\\d{1,15}$`);
  const exact = columns.find((c) => written.test(normaliseTicket(c.text ?? "")));
  if (exact) return { ticket: normaliseTicket(exact.text!), from: exact.title };
  const numbered = columns.find((c) => (c.type === "item_id" || c.type === "auto_number") && /^\d{1,15}$/.test((c.text ?? "").trim()));
  if (numbered) return { ticket: `${prefix}-${numbered.text!.trim()}`, from: numbered.title };
  return { ticket: `${prefix}-${itemId}`, from: "the item's ID" };
}
