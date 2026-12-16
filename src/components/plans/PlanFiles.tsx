"use client";

// A plan's files as a folder tree (docs/plan/…, docs/info-graphic/…, docs/mockup/…) with the chosen file beside it.
// Switching animates: the highlight slides to the chosen file (and between Rendered / Source), and the file
// fades in. Reduced motion: the highlight jumps and the file only fades.
// Markdown renders through <Markdown> (React elements only). HTML (infographic, mockups) runs in a sandboxed frame with
// no scripts and a CSP that blocks every outside request, so a pasted page can't run code or call home.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Code2, Copy, Eye, FileCode2, FileText, Folder, FolderOpen } from "lucide-react";
import { Markdown } from "@/components/plans/Markdown";
import { useNavPill } from "@/components/shell/useNavPill";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import type { PlanFile } from "@/lib/types";

const FRAME_CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">`;

/**
 * The page as the frame shows it: the viewer's theme on <html data-theme="light|dark"> (pages style both looks
 * with :root and :root[data-theme="dark"]), then the CSP. The doctype stays first so the page isn't in quirks
 * mode; the page's own <html …> tag later only adds attributes this one doesn't set.
 */
function frameDoc(content: string, theme: "light" | "dark"): string {
  const body = content.replace(/^\s*<!doctype[^>]*>/i, "");
  return `<!doctype html><html data-theme="${theme}">${FRAME_CSP}${body}`;
}

/** The app's current theme (html[data-theme]), kept in step when the user switches it. */
function usePageTheme(): "light" | "dark" {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const read = () => setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);
  return theme;
}

interface Dir {
  name: string;
  path: string;
  dirs: Dir[];
  files: PlanFile[];
}

function buildTree(files: PlanFile[]): Dir {
  const root: Dir = { name: "", path: "", dirs: [], files: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let dir = root;
    for (const part of parts.slice(0, -1)) {
      const path = dir.path ? `${dir.path}/${part}` : part;
      let next = dir.dirs.find((d) => d.name === part);
      if (!next) dir.dirs.push((next = { name: part, path, dirs: [], files: [] }));
      dir = next;
    }
    dir.files.push(f);
  }
  return root;
}

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export function PlanFiles({ files, label = "Plan files", tall = false }: { files: PlanFile[]; label?: string; tall?: boolean }) {
  const height = tall ? "h-[min(75vh,56rem)]" : "h-[36rem]";
  const maxHeight = tall ? "max-h-[min(75vh,56rem)]" : "max-h-[36rem]";
  const tree = useMemo(() => buildTree(files), [files]);
  const [selected, setSelected] = useState(files[0]?.path ?? "");
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [source, setSource] = useState(false);
  const [copied, setCopied] = useState(false);
  const file = files.find((f) => f.path === selected) ?? files[0];
  const theme = usePageTheme();

  const treeRef = useRef<HTMLElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLDivElement>(null);
  const filePill = useNavPill(treeRef, `${file?.path}|${[...closed].join(",")}`, '[data-pill-active="true"]');
  const viewPill = useNavPill(toggleRef, `${file?.path}|${source}`, '[data-pill-active="true"]');
  const shownKey = useRef<string | null>(null);
  useGSAP(
    () => {
      const key = `${file?.path}|${source}`;
      const first = shownKey.current === null;
      const sameFile = shownKey.current?.split("|")[0] === file?.path;
      shownKey.current = key;
      if (first || !viewRef.current) return;
      const reduced = prefersReducedMotion();
      gsap.fromTo(
        viewRef.current,
        { autoAlpha: 0, y: reduced || sameFile ? 0 : 8 },
        { autoAlpha: 1, y: 0, duration: reduced ? 0.12 : 0.24, ease: "power2.out", clearProps: "opacity,visibility,transform" },
      );
    },
    { dependencies: [file?.path, source], scope: viewRef },
  );

  if (!file) return null;
  const isHtml = file.path.endsWith(".html");

  function toggle(path: string) {
    setClosed((c) => {
      const next = new Set(c);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setSource(true); // clipboard blocked: show the source so it can be selected by hand
    }
  }

  function renderDir(dir: Dir, depth: number) {
    return (
      <ul className="flex flex-col gap-0.5" role={depth === 0 ? undefined : "group"}>
        {dir.dirs.map((d) => {
          const open = !closed.has(d.path);
          return (
            <li key={d.path}>
              <button
                type="button"
                onClick={() => toggle(d.path)}
                aria-expanded={open}
                style={{ paddingLeft: `${depth * 14 + 6}px` }}
                className="relative flex w-full items-center gap-1.5 rounded-lg py-1.5 pr-2 text-left text-sm text-ink-2 hover:bg-surface-3 hover:text-ink"
              >
                <ChevronRight className={`size-3.5 shrink-0 transition-transform ${open ? "rotate-90" : ""}`} strokeWidth={2} aria-hidden="true" />
                {open ? <FolderOpen className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> : <Folder className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
                <span className="truncate">{d.name}</span>
              </button>
              {open && renderDir(d, depth + 1)}
            </li>
          );
        })}
        {dir.files.map((f) => {
          const active = f.path === file.path;
          const Icon = f.path.endsWith(".html") ? FileCode2 : FileText;
          return (
            <li key={f.path}>
              <button
                type="button"
                onClick={() => {
                  setSelected(f.path);
                  setSource(false);
                }}
                aria-current={active ? "true" : undefined}
                data-pill-active={active ? "true" : undefined}
                title={f.path}
                style={{ paddingLeft: `${depth * 14 + 26}px` }}
                className={`relative flex w-full items-center gap-1.5 rounded-lg py-1.5 pr-2 text-left text-sm transition-colors duration-300 ${active ? "bg-inverse font-medium text-inverse-ink" : "text-ink hover:bg-surface-3"}`}
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{fileName(f.path)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className={`grid overflow-hidden rounded-2xl border border-line ${tall ? "md:grid-cols-[16rem_minmax(0,1fr)]" : "md:grid-cols-[13.5rem_minmax(0,1fr)]"}`}>
      <nav ref={treeRef} aria-label={label} className="relative border-b border-line bg-surface-2 p-2 md:border-b-0 md:border-r">
        <span ref={filePill} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 rounded-lg bg-inverse" />
        {renderDir(tree, 0)}
      </nav>

      <section aria-label={file.path} className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
          <code className="min-w-0 flex-1 truncate font-mono text-xs text-ink-2" title={file.path}>
            {file.path}
          </code>
          <div ref={toggleRef} className="relative flex rounded-full bg-surface-2 p-0.5 text-xs font-medium" role="group" aria-label="View">
            <span ref={viewPill} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 rounded-full bg-surface shadow-sm" />
            <button
              type="button"
              onClick={() => setSource(false)}
              aria-pressed={!source}
              data-pill-active={!source ? "true" : undefined}
              className={`relative flex h-7 items-center gap-1 rounded-full px-2.5 transition-colors duration-300 ${!source ? "bg-surface text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}
            >
              <Eye className="size-3.5" strokeWidth={2} aria-hidden="true" />
              {isHtml ? "Preview" : "Rendered"}
            </button>
            <button
              type="button"
              onClick={() => setSource(true)}
              aria-pressed={source}
              data-pill-active={source ? "true" : undefined}
              className={`relative flex h-7 items-center gap-1 rounded-full px-2.5 transition-colors duration-300 ${source ? "bg-surface text-ink shadow-sm" : "text-ink-2 hover:text-ink"}`}
            >
              <Code2 className="size-3.5" strokeWidth={2} aria-hidden="true" />
              Source
            </button>
          </div>
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? `${fileName(file.path)} copied` : `Copy ${fileName(file.path)}`}
            title={copied ? "Copied" : "Copy file"}
            className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-surface-3 hover:text-ink"
          >
            {copied ? <Check className="size-4 text-ok" strokeWidth={2.25} aria-hidden="true" /> : <Copy className="size-4" strokeWidth={1.75} aria-hidden="true" />}
          </button>
        </div>

        <div ref={viewRef} className="min-w-0">
        {source ? (
          <pre key={file.path} data-lenis-prevent tabIndex={0} aria-label={`Source of ${file.path}`} className={`${maxHeight} overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-ink-2`}>
            {file.content}
          </pre>
        ) : isHtml ? (
          <iframe
            key={file.path}
            title={`Page: ${file.path}`}
            sandbox=""
            referrerPolicy="no-referrer"
            srcDoc={frameDoc(file.content, theme)}
            style={{ colorScheme: theme }}
            className={`${height} w-full bg-surface`}
          />
        ) : (
          <div key={file.path} data-lenis-prevent tabIndex={0} aria-label={`Contents of ${file.path}`} className={`${maxHeight} overflow-auto p-5 sm:p-6`}>
            <Markdown source={file.content} />
          </div>
        )}
        </div>
      </section>
    </div>
  );
}
