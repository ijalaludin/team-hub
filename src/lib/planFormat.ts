// The standard plan layout and the bundle a developer's AI tool sends back (pure: used by the server, the
// mock check mirrors its path rules). A plan is a set of files:
//
//   docs/plan/01-overview.md      required: ## Goal (becomes the plan overview), ## Context, ## Out of scope
//   docs/plan/02-steps.md         required: "1. [ ] Step title" lines, indented lines under one are its detail
//   docs/plan/03-design.md        optional: data model, API, UI, anything decided that is not a step
//   docs/plan/04-testing.md       optional: how the work is verified, risks, open questions
//   docs/plan/NN-<slug>.md        optional extras, 05 to 99
//   docs/info-graphic/plan.html   optional: one self-contained page summing the plan up visually
//   docs/mockup/<name>.html       optional: static screen mockups, one self-contained page each
//   docs/handover/01-handover-card.html … 04-runbook.html   required: the L2 support handover, 4 one-page infographics
//
// The bundle wraps each file in marker lines, so file contents may hold any Markdown, code fences included:
//
//   === FILE: docs/plan/01-overview.md ===
//   ...
//   === END FILE ===
import type { PlanFile, PlanStep } from "@/lib/types";

export const OVERVIEW_PATH = "docs/plan/01-overview.md";
export const STEPS_PATH = "docs/plan/02-steps.md";
export const INFOGRAPHIC_PATH = "docs/info-graphic/plan.html";
export const MOCKUP_DIR = "docs/mockup/";
/** The L2 support handover: recorded with the plan, before work starts. */
export const HANDOVER_PAGES = [
  { path: "docs/handover/01-handover-card.html", title: "Handover card", answers: "What changed?" },
  { path: "docs/handover/02-application-flow.html", title: "Application flow", answers: "Which application is affected?" },
  { path: "docs/handover/03-data-model.html", title: "Data model (ERD)", answers: "Where is the data?" },
  { path: "docs/handover/04-runbook.html", title: "Known-issue runbook", answers: "How do I fix it?" },
] as const;
const HANDOVER_PATHS = new Set<string>(HANDOVER_PAGES.map((p) => p.path));
export const isHandoverPath = (path: string) => HANDOVER_PATHS.has(path);

export const PLAN_LIMITS = {
  files: 20,
  markdownChars: 50_000,
  htmlChars: 150_000,
  totalChars: 500_000,
  steps: 40,
  stepTitle: 200,
  stepDetail: 500,
  overview: 1_000,
} as const;

const MD_PATH = /^docs\/plan\/(\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const MOCKUP_PATH = /^docs\/mockup\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;
const START = /^===\s*FILE:\s*(.+?)\s*===\s*$/;
const END = /^===\s*END FILE\s*===\s*$/;

export function isPlanPath(path: string) {
  return path === INFOGRAPHIC_PATH || MD_PATH.test(path) || MOCKUP_PATH.test(path) || HANDOVER_PATHS.has(path);
}

export const isMockupPath = (path: string) => MOCKUP_PATH.test(path);

/** Markdown files by number, then HTML by path (handover, info-graphic, mockup). */
export function sortPlanFiles(files: PlanFile[]): PlanFile[] {
  return [...files].sort((a, b) => {
    const ah = a.path.endsWith(".html"), bh = b.path.endsWith(".html");
    if (ah !== bh) return ah ? 1 : -1;
    return a.path.localeCompare(b.path);
  });
}

/** Splits a pasted bundle into files and checks paths, duplicates and sizes. Text outside the markers is ignored. */
function readBundle(text: string): { files: PlanFile[]; errors: string[] } {
  const errors: string[] = [];
  const files: PlanFile[] = [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let current: { path: string; body: string[] } | null = null;

  for (const line of lines) {
    if (current) {
      if (END.test(line)) {
        files.push({ path: current.path, content: current.body.join("\n").trim() + "\n" });
        current = null;
      } else if (START.test(line)) {
        errors.push(`${current.path} has no "=== END FILE ===" line before the next file starts.`);
        current = { path: START.exec(line)![1], body: [] };
      } else current.body.push(line);
    } else {
      const m = START.exec(line);
      if (m) current = { path: m[1], body: [] };
    }
  }
  if (current) errors.push(`${current.path} has no "=== END FILE ===" line.`);

  if (!files.length && !errors.length) {
    return { files, errors: ['No files found. Paste the whole answer from your AI tool, including the "=== FILE: … ===" lines.'] };
  }

  const seen = new Set<string>();
  let total = 0;
  for (const f of files) {
    if (!isPlanPath(f.path)) {
      errors.push(`${f.path} is not a plan file. Use docs/plan/NN-name.md, docs/handover/01-handover-card.html … 04-runbook.html, ${INFOGRAPHIC_PATH} or docs/mockup/name.html (lower case, dashes).`);
      continue;
    }
    if (seen.has(f.path)) errors.push(`${f.path} appears twice.`);
    seen.add(f.path);
    const limit = f.path.endsWith(".html") ? PLAN_LIMITS.htmlChars : PLAN_LIMITS.markdownChars;
    if (f.content.length > limit) errors.push(`${f.path} is too long (${f.content.length.toLocaleString("en")} characters, at most ${limit.toLocaleString("en")}).`);
    if (!f.content.trim()) errors.push(`${f.path} is empty.`);
    total += f.content.length;
  }
  if (files.length > PLAN_LIMITS.files) errors.push(`A plan has at most ${PLAN_LIMITS.files} files; this one has ${files.length}.`);
  if (total > PLAN_LIMITS.totalChars) errors.push(`The plan is too long in total (at most ${PLAN_LIMITS.totalChars.toLocaleString("en")} characters).`);
  return { files, errors };
}

export type ParsedPlan =
  | { ok: true; files: PlanFile[]; overview: string; steps: Omit<PlanStep, "id">[] }
  | { ok: false; errors: string[] };

/** Reads a pasted plan bundle into files, the overview and the steps. */
export function parsePlanBundle(text: string): ParsedPlan {
  const { files, errors } = readBundle(text);
  if (!files.length) return { ok: false, errors };

  const byPath = new Map(files.map((f) => [f.path, f.content]));
  const overviewMd = byPath.get(OVERVIEW_PATH);
  const stepsMd = byPath.get(STEPS_PATH);
  if (!overviewMd) errors.push(`${OVERVIEW_PATH} is missing.`);
  if (!stepsMd) errors.push(`${STEPS_PATH} is missing.`);
  for (const page of HANDOVER_PAGES) {
    if (!byPath.has(page.path)) errors.push(`${page.path} (L2 handover: ${page.title}) is missing. Copy the plan prompt again: it asks for all 4 handover pages.`);
  }

  const overview = overviewMd ? readSection(overviewMd, "goal") : "";
  if (overviewMd && !overview) errors.push(`${OVERVIEW_PATH} needs a "## Goal" section with a sentence or two under it.`);
  if (overview.length > PLAN_LIMITS.overview) errors.push(`The Goal in ${OVERVIEW_PATH} is too long (at most ${PLAN_LIMITS.overview} characters).`);

  const steps = stepsMd ? readSteps(stepsMd) : [];
  if (stepsMd && !steps.length) errors.push(`${STEPS_PATH} has no steps. Write each as "1. [ ] Step title".`);
  if (steps.length > PLAN_LIMITS.steps) errors.push(`A plan has at most ${PLAN_LIMITS.steps} steps; this one has ${steps.length}.`);
  for (const s of steps) {
    if (s.title.length > PLAN_LIMITS.stepTitle) errors.push(`Step ${s.order}'s title is too long (at most ${PLAN_LIMITS.stepTitle} characters).`);
    if (s.detail && s.detail.length > PLAN_LIMITS.stepDetail) errors.push(`Step ${s.order}'s detail is too long (at most ${PLAN_LIMITS.stepDetail} characters).`);
  }

  if (errors.length) return { ok: false, errors: [...new Set(errors)] };
  return { ok: true, files: sortPlanFiles(files), overview, steps };
}

/** The text under "## <name>", as one paragraph. */
function readSection(md: string, name: string): string {
  const lines = md.split("\n");
  const start = lines.findIndex((l) => l.trim().replace(/^##\s+/, "").toLowerCase() === name && /^##\s/.test(l.trim()));
  if (start < 0) return "";
  const body: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (/^#{1,2}\s/.test(l.trim())) break;
    body.push(l.trim());
  }
  return plainText(body.join(" "));
}

/** The overview shows as plain text (Plans page, task page), so drop inline Markdown marks. */
function plainText(md: string): string {
  return md
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/(^|\s)[*_](\S[^*_]*\S|\S)[*_](?=\s|[.,;:!?]|$)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}

/** "1. [ ] Title" or "1. [x] Title" lines; indented lines right under one are its detail. Numbered in file order. */
function readSteps(md: string): Omit<PlanStep, "id">[] {
  const steps: Omit<PlanStep, "id">[] = [];
  let detail: string[] | null = null;
  const flush = () => {
    if (detail && steps.length) steps[steps.length - 1].detail = detail.join(" ").replace(/\s+/g, " ").trim() || null;
    detail = null;
  };
  for (const line of md.split("\n")) {
    const m = /^\s{0,3}\d+[.)]\s+\[([ xX])\]\s+(.+?)\s*$/.exec(line);
    if (m) {
      flush();
      steps.push({ order: steps.length + 1, title: m[2].replace(/\s+/g, " "), detail: null, isDone: m[1] !== " " });
      detail = [];
    } else if (detail && /^\s{2,}\S/.test(line)) {
      detail.push(line.trim().replace(/^[-*]\s+/, ""));
    } else if (line.trim()) flush();
  }
  flush();
  return steps;
}
