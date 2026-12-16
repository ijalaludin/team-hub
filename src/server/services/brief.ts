// AI task brief (BLUEPRINT §6, module: ai-integration): the markdown a developer hands to their own AI tool.
// The UI's "Copy for AI" button copies this text; GET /api/v1/tasks/{code}/brief will return the same.
// Never embeds a token: the curl call reads $TEAMHUB_TOKEN, which each developer sets to their own token.
import { HANDOVER_PAGES, PLAN_LIMITS, isHandoverPath, isMockupPath } from "@/lib/planFormat";
import { PLAN_STATUS_LABEL, STATUS_LABEL } from "@/lib/types";
import type { TaskDetail } from "@/server/services/projects";

const PRIORITY_LABEL = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" } as const;
const TYPE_LABEL = { FEATURE: "Feature", ENHANCEMENT: "Enhancement", BUG: "Bug", CHORE: "Chore" } as const;

/** @param origin the app's base URL, e.g. "https://teamhub.example.com" */
export function buildBrief(d: TaskDetail, origin: string): string {
  const t = d.card;
  const lines: string[] = [];
  const push = (...l: string[]) => lines.push(...l);

  push(
    `# ${t.code}: ${t.title}`,
    "",
    `- **Project:** ${d.project.name} (${d.project.key}) · repositories: ${d.project.repos.map((r) => r.name).join(", ")}`,
    `- **Type:** ${TYPE_LABEL[t.type]} · **Priority:** ${PRIORITY_LABEL[t.priority]} · **Status:** ${STATUS_LABEL[t.status]}`,
    `- **Assignee:** ${t.assignee ?? "Unassigned"}${d.dueLong ? ` · **Due:** ${d.dueLong}` : ""}`,
    "",
  );
  if (d.description) push("## Description", "", d.description, "");
  else if (d.code.monday) push("## Description", "", `See the monday.com item: ${d.code.monday.url}`, "");

  push("## Plan", "");
  if (!d.plan) {
    push("No plan yet. Write one and get it approved before starting work.", "");
  } else {
    if (d.plan.status !== "APPROVED") {
      push(`> Plan status: **${PLAN_STATUS_LABEL[d.plan.status]}**. It is not approved yet: do not start implementation until it is.`, "");
    }
    push(d.plan.overview, "");
    for (const s of d.plan.steps) push(`${s.order}. [${s.isDone ? "x" : " "}] ${s.title}${s.detail ? ` (${s.detail})` : ""}`);
    if (d.plan.reviewNote) push("", `Team Lead note: ${d.plan.reviewNote}`);
    push("");
    // The full plan documents. HTML pages (infographic, mockups) are for people and too long to paste: mockups are
    // only listed, so the AI tool knows they exist.
    for (const f of d.plan.files.filter((f) => !f.path.endsWith(".html"))) {
      push(`### Plan file: ${f.path}`, "", "~~~~markdown", f.content.trimEnd(), "~~~~", "");
    }
    const handover = d.plan.files.filter((f) => isHandoverPath(f.path));
    if (handover.length) {
      push(`L2 support handover pages (HTML, on the task's Plan tab: ${origin}/tasks/${t.code}#plan): ${handover.map((f) => `\`${f.path}\``).join(", ")}. Keep them true when the work changes.`, "");
    }
    const mockups = d.plan.files.filter((f) => isMockupPath(f.path));
    if (mockups.length) {
      push(
        `Screen mockups (HTML, view them on the task's Plan tab: ${origin}/tasks/${t.code}#plan): ${mockups.map((f) => `\`${f.path}\``).join(", ")}.`,
        "Match the UI to them; ask for the file's source if you need the exact markup.",
        "",
      );
    }
  }

  const c = d.code;
  push("## Code", "");
  push(c.repos.length > 1 ? `This task changes ${c.repos.length} repositories. Use the same branch name in each.` : "This task changes one repository.", "");
  for (const r of c.repos) {
    push(`- **${r.name}:** ${r.url} (base branch \`${r.defaultBranch}\`)`);
    if (c.branch) push(`  - ${r.commits ? `\`git switch ${c.branch}\`` : `new branch: \`git switch -c ${c.branch} origin/${r.defaultBranch}\``}`);
  }
  if (c.branch) push(`- **Work on branch:** \`${c.branch}\``);
  else push(`- **Branch:** none set yet. Ask the Team Lead; it must contain \`${c.ticket ?? t.code}\`.`);
  if (c.monday) push(`- **monday.com ticket:** ${c.ticket ? `${c.ticket} · ` : ""}${c.monday.url}`);
  const ref = c.ticket ?? t.code;
  push(`- Mention \`${ref}\` in every commit message, e.g. \`feat(${ref}): short summary\`.`);
  if (c.commits.length) {
    push("", `Commits so far (newest first, ${c.commits.length} total):`);
    for (const x of c.commits.slice(0, 5)) push(`- \`${x.shortSha}\`${c.repos.length > 1 ? ` (${x.repo})` : ""} ${x.message}`);
  }
  push("");

  push("## Owned paths: only modify these", "", "Written as `repository:path`.", "");
  if (d.scope.length) for (const p of d.scope) push(`- \`${p}\``);
  else push("- None recorded. Ask the Team Lead which paths this task owns before changing files.");
  push("");

  push("## Paths owned by other active tasks: do not modify without coordination", "");
  if (d.otherOwned.length) {
    for (const o of d.otherOwned) push(`- ${o.code} (${o.assignee ?? "unassigned"}): ${o.paths.map((p) => `\`${p}\``).join(", ")}`);
  } else push("- None.");
  push("");

  push("## Dependencies", "");
  if (d.dependsOn.length) {
    for (const x of d.dependsOn) push(`- ${x.code} ${x.title}: ${STATUS_LABEL[x.status]}${x.status === "DONE" ? "" : " (not done yet: plan around it)"}`);
  } else push("- None.");
  push("");

  push(
    "## Rules",
    "",
    "- Do not expand the scope beyond the approved plan; propose a new task instead.",
    "- Report blockers as soon as you hit them (post progress with status BLOCKED and the blocker).",
    "- Verify before claiming done: run the build and tests, and say what you ran.",
    "",
    "## Report progress",
    "",
    "Post a report after each meaningful step. Set `TEAMHUB_TOKEN` to your personal API token (Settings → API tokens).",
    "",
    "```bash",
    `curl -X POST "${origin}/api/v1/tasks/${t.code}/progress" \\`,
    '  -H "Authorization: Bearer $TEAMHUB_TOKEN" \\',
    '  -H "Content-Type: application/json" \\',
    "  -d '{",
    '    "statusAfter": "IN_PROGRESS",',
    '    "percent": 50,',
    '    "completedWork": "What is done since the last report",',
    '    "pendingWork": "What is left",',
    '    "blockers": null,',
    '    "filesModified": "Paths changed",',
    '    "dbChanges": null,',
    '    "apiChanges": null,',
    '    "testResults": "Commands run and their result"',
    "  }'",
    "```",
    "",
    `statusAfter is one of: ${Object.keys(STATUS_LABEL).join(", ")}.`,
  );

  return lines.join("\n");
}

/**
 * "Copy plan prompt": tells the developer's AI tool to gather every planning file it wrote for the task and
 * rewrite them in the standard layout (src/lib/planFormat.ts) as one bundle, which the developer pastes back
 * into the task page.
 */
export function buildPlanPrompt(d: TaskDetail): string {
  const t = d.card;
  const L = PLAN_LIMITS;
  const lines = [
    `# Submit the plan for ${t.code}: ${t.title}`,
    "",
    `You helped plan ${t.code} (${d.project.name}). Collect every planning file written for this task: plan`,
    "documents, design notes, checklists and to-do lists, in this repository or in this conversation.",
    "Merge them into the TeamHub plan layout below, add the L2 support handover pages, and print the result as one",
    "bundle.",
    "",
    "## Rules",
    "",
    "- Keep every decision, step and open question from the original files; drop only repetition.",
    "- Don't add work that isn't in the original plans. If something is unclear, list it under Open questions.",
    "- Anything that fits no other file goes in 03-design.md.",
    "- Don't create or change files in the repository: only print the bundle.",
    "",
    "## Layout",
    "",
    "```",
    "docs/",
    "  plan/",
    `    01-overview.md      required`,
    `    02-steps.md         required`,
    `    03-design.md        optional`,
    `    04-testing.md       optional`,
    `    05-<name>.md …      optional extras, numbered 05 to 99, lower case with dashes`,
    "  handover/",
    `    01-handover-card.html      required (L2 handover, see below)`,
    `    02-application-flow.html   required`,
    `    03-data-model.html         required`,
    `    04-runbook.html            required`,
    "  info-graphic/",
    `    plan.html           optional`,
    "  mockup/",
    `    <screen-name>.html  optional, one per screen, lower case with dashes`,
    "```",
    "",
    "### 01-overview.md",
    "",
    "```markdown",
    `# ${t.code}: ${t.title}`,
    "",
    "## Goal",
    "One or two sentences: what this delivers and why. (Shown as the plan summary.)",
    "",
    "## Context",
    "What exists today and what prompted the work.",
    "",
    "## Out of scope",
    "- What this task will not do",
    "```",
    "",
    "### 02-steps.md",
    "",
    "Each step is one numbered checkbox line. Indented lines right under a step are its detail (one short line).",
    "Mark a step `[x]` only if it is already done.",
    "",
    "```markdown",
    "# Steps",
    "",
    "1. [ ] Add the Plan files model",
    "   Plan gets files[]; migration adds PlanFile",
    "2. [ ] Build the import form",
    "```",
    "",
    "### 03-design.md",
    "",
    "Sections as needed: `## Data model`, `## API`, `## UI`, `## Decisions` (with the reason for each).",
    "",
    "### 04-testing.md",
    "",
    "Sections as needed: `## How it is verified`, `## Risks`, `## Open questions`.",
    "",
    "### info-graphic/plan.html",
    "",
    "One self-contained HTML page that sums the plan up at a glance: the goal, the steps as a timeline, the",
    "main parts touched, and risks. Inline CSS only: no JavaScript, no external fonts, images or links (they",
    "are blocked when it is shown). Leave this file out rather than pad it.",
    "",
    ...handoverSection(d),
    "### mockup/<screen-name>.html",
    "",
    "Include any screen mockups from the original plans, one self-contained static HTML page per screen (e.g.",
    "`docs/mockup/login.html`). Same rules as the infographic: inline CSS only, no JavaScript, no external fonts,",
    "images or links; images only as `data:` URLs. Don't invent mockups that weren't in the original plans.",
    "",
    "## Limits",
    "",
    `- At most ${L.files} files, ${L.steps} steps; each Markdown file under ${L.markdownChars.toLocaleString("en")} characters, each HTML file under ${L.htmlChars.toLocaleString("en")}, ${L.totalChars.toLocaleString("en")} in total.`,
    `- Step titles under ${L.stepTitle} characters, the Goal under ${L.overview}.`,
    "",
    "## Output",
    "",
    "Print only the bundle: each file starts with a `=== FILE: <path> ===` line and ends with an",
    "`=== END FILE ===` line, with the file's content between them as-is. Wrap the whole bundle in a",
    "`~~~~` fence so it is easy to copy. Example:",
    "",
    "~~~~",
    "=== FILE: docs/plan/01-overview.md ===",
    `# ${t.code}: ${t.title}`,
    "",
    "## Goal",
    "…",
    "=== END FILE ===",
    "=== FILE: docs/plan/02-steps.md ===",
    "# Steps",
    "",
    "1. [ ] …",
    "=== END FILE ===",
    "~~~~",
    "",
    "After the closing `~~~~`, outside the bundle, list every placeholder you used (page and placeholder) and",
    "anything you were not sure about, so the developer can fill them in before pasting.",
    "",
    `The developer pastes the bundle into ${t.code}'s Plan section in TeamHub, which sends it to the Team Lead for review.`,
  ];
  if (d.plan) {
    lines.push(
      "",
      "## The current plan in TeamHub",
      "",
      `Version ${d.plan.version}, ${PLAN_STATUS_LABEL[d.plan.status].toLowerCase()}. The new bundle replaces it, so carry over what still holds.`,
    );
    if (d.plan.reviewNote) lines.push("", `Team Lead note to address: ${d.plan.reviewNote}`);
  }
  return lines.join("\n");
}

/**
 * The L2 support handover part of the plan prompt: 4 one-page infographics recorded with the plan before work
 * starts, so L2 (not involved in the work) can understand each page in under a minute. Facts TeamHub already
 * knows are filled in; the rest come from the plan or stay as [PLACEHOLDERS].
 */
function handoverSection(d: TaskDetail): string[] {
  const t = d.card;
  const c = d.code;
  const [card, flow, erd, runbook] = HANDOVER_PAGES;
  const known = [
    `- Enhancement ID and title: ${c.ticket ? `${c.ticket} (${t.code})` : t.code}: ${t.title}`,
    `- Ticket link: ${c.monday?.url ?? "[TICKET LINK]"}`,
    `- Developer: ${t.assignee ?? "[DEVELOPER]"}`,
    `- Release date: ${d.dueLong ? `${d.dueLong} (planned)` : "[RELEASE DATE]"}`,
    `- Repositories (applications) in the project: ${d.project.repos.map((r) => r.name).join(", ")}; this task changes: ${c.repos.map((r) => r.name).join(", ")}`,
    `- Branch: ${c.branch ?? "[BRANCH]"}`,
  ];
  return [
    "### handover/: L2 support handover (4 pages)",
    "",
    "Create an L2 support handover for this task as 4 one-page infographics, one HTML file per page, that read",
    "as one design canvas. L2 was not involved in this work, so they must understand each page in under one",
    "minute. Describe the enhancement as it will be on release, in the present tense: from the plan, plus any",
    "work already done if this is an update. The plan can be updated later; each new version of the bundle",
    "replaces these pages, so keep them in step with the plan files.",
    "",
    "Known facts from TeamHub (use them as they are):",
    "",
    ...known,
    "",
    "#### Source rules",
    "",
    "- Use only facts from the plan and this conversation: the planned changes, the files it will change, and",
    "  the real application, table and column names.",
    "- Do not invent anything. If a fact is missing, write a placeholder like [TICKET LINK] and list every",
    "  placeholder after the bundle (see Output).",
    "",
    `#### Page 1: ${card.path} (answers: ${card.answers.toLowerCase()})`,
    "",
    "- Header band: enhancement ID and title, release date, developer, ticket link",
    "- What changed: 3 short plain sentences",
    "- Applications touched: one icon chip per application, saying what changed in it; also show applications",
    "  that were NOT changed",
    "- Data touched: new and changed tables and columns",
    "- How to check: what \"working\" looks like and what \"failing\" looks like",
    "- If it breaks: first action, rollback step, who to call",
    "",
    `#### Page 2: ${flow.path} (answers: ${flow.answers.toLowerCase()})`,
    "",
    "- One node per step: icon, step name, application name under it",
    "- Numbered badges show the step order; branch the flow where it splits",
    "- Arrows between nodes, labelled with the integration type (API call, job, file, queue)",
    "- Key at the bottom listing each application and its icon colour",
    "- One line telling L2 to check the step before and the step after an issue",
    "",
    `#### Page 3: ${erd.path} (answers: ${erd.answers.toLowerCase()})`,
    "",
    "- One box per table: coloured top bar with a database icon and the table name, striped rows, PK/FK badge",
    "  on the left, column name, data type on the right",
    "- Tag NEW TABLE in the header of a table added by this enhancement",
    "- Tag NEW beside each added column and MODIFIED beside each changed column",
    "- Crow's-foot relationship lines with 1 and N at each end",
    "- Header colour = owning system",
    "- Legend at the bottom: badges, one/many, the three tags, system colours",
    "- Show only tables this enhancement touches plus their direct neighbours",
    "- No patch instructions on this page",
    "- If the plan touches no tables, say so in one line on the page instead",
    "",
    `#### Page 4: ${runbook.path} (answers: ${runbook.answers.toLowerCase()})`,
    "",
    "- One card per likely issue, with 5 steps in a row, each with its own icon and colour: 1 Symptom, 2 Cause,",
    "  3 Check, 4 Patch, 5 Verify",
    "- Include check query and patch script names if they exist",
    "- Take the issues from the risks and test cases in the plan (04-testing.md)",
    "- Footer line: add a new row on the same day a new issue is solved",
    "",
    "#### Style rules (all 4 pages)",
    "",
    "- The canvas follows the viewer's theme: TeamHub sets `<html data-theme=\"light\">` or",
    "  `<html data-theme=\"dark\">`. Define colours as CSS variables under `:root` (light) and",
    "  `:root[data-theme=\"dark\"]` (dark); don't set data-theme yourself. Both: a canvas with a dotted grid,",
    "  cards with rounded corners (light: white cards on light grey; dark: dark grey cards on near-black)",
    "- Application colours, tag colours and the orange/grey borders stay the same in both themes; check text",
    "  contrast in both",
    "- Small grey label above each title: \"DOCUMENT n - ANSWERS: <question>\"",
    "- Every section, step and application gets a simple line icon in a coloured tile; use generic icons drawn",
    "  as inline SVG, not real product logos",
    "- One fixed colour per application, the same on every page",
    "- Orange border = new or changed by this enhancement; grey border = unchanged",
    "- Simple English, short sentences, no long paragraphs",
    "- Each page must fit one screen (about 1280 x 800) with nothing cut off or overlapping; use CSS grid or",
    "  flex so it also reads at narrower widths",
    "- Technical limits (TeamHub shows the pages in a locked-down frame): one self-contained HTML file per page,",
    "  inline CSS only, no JavaScript, no external fonts, images, stylesheets or links; images only as `data:`",
    "  URLs; use system fonts",
    "",
    "#### Before you finish",
    "",
    "- If you can render HTML, look at each finished page and fix any cut-off or overlapping content",
    "- Check every page against the plan files in the bundle",
    "",
  ];
}
