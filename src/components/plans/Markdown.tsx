// A small Markdown renderer for plan files. It builds React elements only (no HTML is injected), so a pasted
// file can't run script or load anything: raw HTML shows as text, images show as their alt text, and links
// keep only http(s), mailto and #anchor targets.
// Covers what plans use: headings, paragraphs, lists (nested, task boxes), code blocks, quotes, tables, rules,
// and inline code, bold, italic, strikethrough and links.
import { Fragment, type ReactNode } from "react";

type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "code"; lang: string; text: string }
  | { kind: "quote"; body: string }
  | { kind: "rule" }
  | { kind: "list"; ordered: boolean; start: number; items: { task: boolean | null; body: string }[] }
  | { kind: "table"; head: string[]; align: ("left" | "center" | "right" | null)[]; rows: string[][] };

const FENCE = /^(\s{0,3})(`{3,}|~{3,})\s*([\w+-]*)/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const ITEM = /^(\s{0,3})([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  const isBlank = (l: string | undefined) => l === undefined || !l.trim();
  const startsBlock = (l: string) => FENCE.test(l) || HEADING.test(l) || RULE.test(l) || ITEM.test(l) || /^\s{0,3}>/.test(l);

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[2];
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(marker)) {
        const l = lines[i++];
        body.push(l.slice(Math.min(fence[1].length, l.search(/\S|$/))));
      }
      i++; // closing fence (or end of file)
      blocks.push({ kind: "code", lang: fence[3], text: body.join("\n") });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length, text: heading[2] });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ kind: "rule" });
      i++;
      continue;
    }

    if (/^\s{0,3}>/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) body.push(lines[i++].replace(/^\s{0,3}>\s?/, ""));
      blocks.push({ kind: "quote", body: body.join("\n") });
      continue;
    }

    if (line.includes("|") && TABLE_SEP.test(lines[i + 1] ?? "") && lines[i + 1].includes("-")) {
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]).map((c) => {
        const l = c.startsWith(":"), r = c.endsWith(":");
        return l && r ? "center" : r ? "right" : l ? "left" : null;
      });
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && !isBlank(lines[i]) && lines[i].includes("|")) rows.push(splitRow(lines[i++]));
      blocks.push({ kind: "table", head, align, rows });
      continue;
    }

    const item = ITEM.exec(line);
    if (item) {
      const ordered = /\d/.test(item[2]);
      const items: { task: boolean | null; body: string }[] = [];
      const indent = item[1].length;
      while (i < lines.length) {
        const m = ITEM.exec(lines[i]);
        if (!m || m[1].length !== indent || /\d/.test(m[2]) !== ordered) break;
        const contentIndent = m[1].length + m[2].length + 1;
        const body = [m[3]];
        i++;
        // Continuation: indented lines, or blank lines followed by indented lines.
        while (i < lines.length) {
          const l = lines[i];
          if (isBlank(l)) {
            const next = lines.slice(i + 1).find((x) => !isBlank(x));
            if (next !== undefined && next.search(/\S/) > indent) {
              body.push("");
              i++;
              continue;
            }
            break;
          }
          const lead = l.search(/\S/);
          if (lead > indent) body.push(l.slice(Math.min(lead, contentIndent)));
          else if (!startsBlock(l) && body[body.length - 1] !== "") body.push(l.trim()); // lazy continuation
          else break;
          i++;
        }
        const task = /^\[([ xX])\]\s+/.exec(body[0]);
        if (task) body[0] = body[0].slice(task[0].length);
        items.push({ task: task ? task[1] !== " " : null, body: body.join("\n") });
      }
      blocks.push({ kind: "list", ordered, start: ordered ? parseInt(item[2], 10) : 1, items });
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && !isBlank(lines[i]) && !(para.length && startsBlock(lines[i]))) para.push(lines[i++].trim());
    blocks.push({ kind: "paragraph", text: para.join("\n") });
  }
  return blocks;
}

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

function safeHref(url: string): string | null {
  const u = url.trim();
  if (/^(https?:|mailto:)/i.test(u) || u.startsWith("#")) return u;
  return null;
}

const INLINE =
  /(`+)([\s\S]*?[^`])\1(?!`)|!\[([^\]]*)\]\(([^)\s]*)[^)]*\)|\[([^\]]+)\]\(([^)\s]*)[^)]*\)|<(https?:\/\/[^>\s]+)>|(\*\*|__)(?=\S)([\s\S]*?\S)\8|(\*|_)(?=\S)([\s\S]*?\S)\10(?![\w*])|~~(?=\S)([\s\S]*?\S)~~|\\([\\`*_{}[\]()#+\-.!|~>])|\n/g;

function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<code key={k} className="rounded bg-surface-3 px-1 py-0.5 font-mono text-[0.85em]">{m[2].trim()}</code>);
    else if (m[4] !== undefined) out.push(<em key={k} className="text-muted">[image: {m[3] || "no description"}]</em>);
    else if (m[5] !== undefined) {
      const href = safeHref(m[6]);
      const label = inline(m[5], k);
      out.push(
        href ? (
          <a key={k} href={href} {...(href.startsWith("#") ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })} className="font-medium underline decoration-line underline-offset-2 hover:decoration-ink">
            {label}
          </a>
        ) : (
          <Fragment key={k}>{label}</Fragment>
        ),
      );
    } else if (m[7]) out.push(<a key={k} href={m[7]} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline underline-offset-2">{m[7]}</a>);
    else if (m[8]) out.push(<strong key={k} className="font-semibold text-ink">{inline(m[9], k)}</strong>);
    else if (m[10]) out.push(<em key={k}>{inline(m[11], k)}</em>);
    else if (m[12] !== undefined) out.push(<del key={k}>{inline(m[12], k)}</del>);
    else if (m[13]) out.push(m[13]);
    else out.push(<br key={k} />);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const HEADING_CLASS = [
  "mt-6 text-2xl font-semibold tracking-tight first:mt-0",
  "mt-6 border-b border-line pb-1.5 text-xl font-semibold tracking-tight first:mt-0",
  "mt-5 text-lg font-semibold first:mt-0",
  "mt-4 text-base font-semibold first:mt-0",
  "mt-4 text-sm font-semibold first:mt-0",
  "mt-4 text-sm font-semibold text-ink-2 first:mt-0",
];

function renderBlocks(blocks: Block[], key: string, tight = false): ReactNode[] {
  return blocks.map((b, idx) => {
    const k = `${key}.${idx}`;
    switch (b.kind) {
      case "heading": {
        const H = `h${Math.min(b.level + 2, 6)}` as "h3"; // the card's own title is h2
        return <H key={k} className={HEADING_CLASS[b.level - 1]}>{inline(b.text, k)}</H>;
      }
      case "paragraph":
        return tight ? <Fragment key={k}>{inline(b.text, k)}</Fragment> : <p key={k} className="mt-3 first:mt-0">{inline(b.text, k)}</p>;
      case "code":
        return (
          <pre key={k} data-lenis-prevent tabIndex={0} className="mt-3 overflow-x-auto rounded-xl bg-surface-2 p-3 font-mono text-xs leading-relaxed text-ink first:mt-0">
            <code>{b.text}</code>
          </pre>
        );
      case "quote":
        return <blockquote key={k} className="mt-3 border-l-2 border-line pl-4 text-ink-2 first:mt-0">{renderBlocks(parseBlocks(b.body), k)}</blockquote>;
      case "rule":
        return <hr key={k} className="my-5 border-line" />;
      case "table":
        return (
          <div key={k} data-lenis-prevent className="mt-3 overflow-x-auto first:mt-0">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  {b.head.map((c, ci) => (
                    <th key={ci} style={{ textAlign: b.align[ci] ?? "left" }} className="border-b border-line px-3 py-2 font-semibold">
                      {inline(c, `${k}h${ci}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((r, ri) => (
                  <tr key={ri} className="border-b border-line last:border-0">
                    {b.head.map((_, ci) => (
                      <td key={ci} style={{ textAlign: b.align[ci] ?? "left" }} className="px-3 py-2 align-top text-ink-2">
                        {inline(r[ci] ?? "", `${k}r${ri}c${ci}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case "list": {
        const hasTask = b.items.some((it) => it.task !== null);
        const L = b.ordered ? "ol" : "ul";
        return (
          <L
            key={k}
            start={b.ordered && b.start !== 1 ? b.start : undefined}
            className={`mt-3 flex flex-col gap-1 first:mt-0 ${hasTask ? "" : b.ordered ? "list-decimal pl-6" : "list-disc pl-5"} marker:text-muted`}
          >
            {b.items.map((it, ii) => {
              const inner = parseBlocks(it.body);
              const single = inner.length === 1 && inner[0].kind === "paragraph";
              const body = renderBlocks(inner, `${k}-${ii}`, single);
              if (it.task === null) return <li key={ii} className={hasTask ? "ml-6 list-disc" : ""}>{body}</li>;
              return (
                <li key={ii} className="flex gap-2">
                  <span
                    aria-label={it.task ? "Done" : "Not done"}
                    role="img"
                    className={`mt-1 grid size-4 shrink-0 place-items-center rounded border text-[10px] font-bold ${it.task ? "border-ok bg-ok text-white" : "border-line"}`}
                  >
                    {it.task ? "✓" : ""}
                  </span>
                  <span className={`min-w-0 ${it.task ? "text-muted line-through decoration-muted" : ""}`}>
                    {b.ordered && <span className="tabular-nums">{b.start + ii}. </span>}
                    {body}
                  </span>
                </li>
              );
            })}
          </L>
        );
      }
    }
  });
}

export function Markdown({ source }: { source: string }) {
  return <div className="text-[15px] leading-relaxed text-ink-2">{renderBlocks(parseBlocks(source), "m")}</div>;
}
