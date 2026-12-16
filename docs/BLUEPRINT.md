# TeamHub — Blueprint v0.1 (DRAFT, awaiting Team Lead approval)

## 1. Purpose
TeamHub records new tasks/enhancements for a project, keeps a plan for each one, and tracks progress,
so every developer can follow their own work without interrupting anyone else's.
Developers use their own AI tools (Claude Code, ChatGPT, Copilot, ...). TeamHub feeds those tools
through a copyable task brief and a REST API with personal tokens.

## 2. Tech stack
| Layer | Choice |
|---|---|
| App | Next.js 15 (App Router) + TypeScript (strict) |
| UI | Tailwind CSS + shadcn/ui |
| Database | Microsoft SQL Server |
| ORM / migrations | Prisma (`sqlserver` provider), `prisma migrate` |
| Auth | Auth.js v5, email + password (bcrypt), JWT session cookie |
| Validation | zod (shared by UI forms and API) |
| Tests | Vitest (unit + service tests against a test DB), Playwright (end-to-end smoke tests) |
| Package manager | npm |

Prisma does not support enums on SQL Server, so enum-like fields are `NVARCHAR` strings checked with zod.

## 3. Roles and permissions
A developer's rights depend on what they are to a project or task: the project's **owner** (one per project,
optional), a task's **assignee** (one, responsible) or one of its **helpers** (up to 5). Rules live in
`src/server/services/access.ts`.

| Action | Team Lead | Developer |
|---|---|---|
| Manage users, invite people, set roles | yes | no |
| Create/edit projects, set the project owner | yes | no |
| Propose a new task/enhancement | yes | yes (lands in BACKLOG, unassigned; the project owner may assign it) |
| Assign/reassign tasks, set priority and due date | yes | project owner |
| Add/remove helpers on a task | yes | project owner, assignee |
| Write/edit plan for a task | yes | project owner, assignee |
| Approve plan | yes | no |
| Change status, post progress | yes | project owner, assignee, helpers |
| Create personal API tokens | yes | yes (own tokens only) |
| Open chests, see collection | own only | own only |

## 4. Data model
```
User          id, email (unique), name, passwordHash, role [TEAM_LEAD|DEVELOPER], isActive, createdAt
Project       id, key (e.g. "TH", unique), name, description, ownerId?, createdById, createdAt
Repository    id, projectId, name (short, unique per project: "web", "api"), url, defaultBranch
              (a project has 1-10; one per application. Removable only while no task uses it)
Task          id, projectId, number, code (= key-number, e.g. TH-12, unique),
              title, description, type [FEATURE|ENHANCEMENT|BUG|CHORE],
              status [BACKLOG|PLANNED|IN_PROGRESS|BLOCKED|IN_REVIEW|DONE],
              priority [LOW|MEDIUM|HIGH|URGENT], assigneeId?, createdById, dueDate?,
              (helpers: TaskHelper taskId, userId; never the assignee, only on an assigned task, at most 5)
              branch? (working branch: feature/<ticket>, e.g. feature/AT-123456), mondayUrl (monday.com item,
              required for new tasks), ticket (monday.com ticket number like AT-123456, unique, required for new
              tasks; older tasks without one have branches containing the code), createdAt, updatedAt
TaskDependency taskId, dependsOnTaskId                 (task can't start until dependency is DONE: warning only)
TaskRepository taskId, repositoryId                   (the repositories a task changes, at least one; its branch
              has the same name in each)
TaskScope     id, taskId, path                         (files/modules the task owns, written "repo:path",
              e.g. "api:src/server/auth/**"; the repo is one of the task's repositories)
Plan          id, taskId (unique), overview (markdown),
              status [DRAFT|SUBMITTED|APPROVED|CHANGES_REQUESTED],
              reviewNote?, approvedById?, approvedAt?, version, updatedAt
PlanStep      id, planId, order, title, detail?, isDone
PlanFile      id, planId, path (unique per plan), content   (standard layout below)
TaskCommit    id, taskId, repositoryId, sha (unique), branch, message (mentions the code), authorId,
              committedAt, additions, deletions, filesChanged   (recorded, not synced: see §10)
ProgressUpdate id, taskId, authorId, source [WEB|API], statusAfter, percent (0-100),
              completedWork, pendingWork, blockers?, filesModified?, dbChanges?, apiChanges?,
              testResults?, createdAt
ApiToken      id, userId, name, prefix (first 8 chars, shown in UI), tokenHash (sha256),
              lastUsedAt?, expiresAt?, revokedAt?, createdAt
Card          id, slug (unique; art at public/cards/<slug>.png), name, title, series,
              rarity [COMMON|UNCOMMON|RARE|EPIC|LEGENDARY], imagePath?, flavor, userId? (portrays a member)
Chest         id, userId, taskId (unique: one per task), tier [WOODEN|SILVER|GOLD], priority (the task's,
              sets the odds), awardedAt, openedAt?, cardIds (rolled on the server when opened, then fixed)
```
Rewards: when a progress report first moves a task to DONE, its assignee gets one chest; Low and Medium
tasks give a Wooden chest (1 card), High a Silver (2), Urgent a Gold (2, one Rare or better). Every 10th
chest in a row without an Epic or better guarantees one. A user's collection is derived from opened chests.
`ProgressUpdate` matches the progress-report format developers already use (completed, pending, files,
DB/API changes, blockers, tests), so an AI tool can post its report as-is.

## 5. Pages
| Route | Content |
|---|---|
| `/login` | Email + password |
| `/` (dashboard) | My tasks by status, blocked tasks, plans waiting for my review (Lead) |
| `/projects` | Project list |
| `/projects/[key]` | Task board (columns by status) + list view with filters |
| `/projects/new` | Team Lead: create a project (key, name, repository, default branch) |
| `/projects/[key]/new` | Propose a task/enhancement: starts from the monday.com item link (required) and its ticket number (required; the branch is feature/<ticket>); the title is read from the item's name (monday.com GraphQL API, server-side token `MONDAY_API_TOKEN`) and stays editable. One item links to one task |
| `/tasks/[code]` | Details, scope (owned paths), dependencies, tabs at the top: **Task** (everything below, with a short plan summary and steps), **Plan** (plan files full width: folder tree, chosen file shown beside it, and **Copy plan prompt / submit plan**: assignee or Lead); progress timeline, **Post progress** (assignee or Lead), **Copy for AI** |
| `/collection` | Your chests to open and your sticker album (every card, collected or not) |
| `/settings/tokens` | Create, view and revoke personal API tokens (shown once on creation) |
| `/settings/monday` | monday.com connection: setup guide and status for everyone; Team Leads paste the API token (saved only after monday.com accepts it), test the connection (optionally reading one item) and remove it. The token stays server-side (encrypted IntegrationSetting row once Prisma lands); views show its last four characters |
| `/admin/users` | Team Lead: create users, set roles, deactivate |

### Plan files (standard layout)
Developers plan with their own AI tool, which leaves planning notes in whatever shape it likes. **Copy plan
prompt** on the task page tells the tool to gather every planning file for the task and rewrite them as:

```
docs/plan/01-overview.md      required: ## Goal (the plan overview), ## Context, ## Out of scope
docs/plan/02-steps.md         required: "1. [ ] Step title" lines; indented lines under a step are its detail
docs/plan/03-design.md        optional: data model, API, UI, decisions
docs/plan/04-testing.md       optional: verification, risks, open questions
docs/plan/NN-<slug>.md        optional extras (05-99)
docs/info-graphic/plan.html   optional: one self-contained page, inline CSS, no scripts or outside resources
docs/mockup/<name>.html       optional: static screen mockups, same rules, one page per screen
docs/handover/01-handover-card.html, 02-application-flow.html, 03-data-model.html, 04-runbook.html
                              required for new plans: the L2 support handover, one-page infographics, same rules
```

The tool prints one bundle (`=== FILE: <path> ===` … `=== END FILE ===` per file); the developer pastes it
into the Plan section. The server checks paths and limits (12 files, 40 steps, 50k characters per Markdown
file, 150k for the HTML, 300k in total), takes the overview from `## Goal` and the steps from 02-steps.md, and
saves the plan as a new version in SUBMITTED (an approved plan needs approval again). These files live in
TeamHub per task, not in the repository, so parallel tasks never collide on `docs/plan/`. Markdown renders
without raw HTML; the infographic shows in a sandboxed frame with scripts and outside requests blocked. The
brief (§6) includes the Markdown files. `PUT /tasks/{code}/plan` accepts the same bundle.

## 6. AI task brief ("Copy for AI")
`GET /api/v1/tasks/{code}/brief` returns markdown, and the UI button copies the same text:
- project, task code, title, type, priority, assignee
- description and the approved plan with steps (done or not done)
- **Owned paths**: only modify these
- **Paths owned by other active tasks**: do not modify without coordination
- dependencies and their status
- standing rules (do not expand scope, report blockers, verify before claiming done)
- the progress-report template plus the exact `curl` call to post progress with the developer's token

## 7. REST API (v1)
Base `/api/v1`. Auth: session cookie (web) **or** `Authorization: Bearer th_<token>` (AI tools).
JSON in and out; errors are `{ "error": { "code", "message" } }`.

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/me` | any | Current user |
| GET | `/projects` | any | List projects |
| POST | `/projects` | Lead | Create project |
| GET | `/tasks?project=&assignee=me&status=` | any | List tasks |
| POST | `/tasks` | any | Create/propose task |
| GET | `/tasks/{code}` | any | Task detail including plan, scope, dependencies |
| PATCH | `/tasks/{code}` | Lead / assignee* | Update fields (*assignee: status only) |
| GET | `/tasks/{code}/brief` | any | AI brief (markdown) |
| PUT | `/tasks/{code}/plan` | Lead / assignee | Create/replace plan (resets to DRAFT) |
| POST | `/tasks/{code}/plan/submit` | assignee | DRAFT -> SUBMITTED |
| POST | `/tasks/{code}/plan/review` | Lead | `{ decision: APPROVED \| CHANGES_REQUESTED, note }` |
| PATCH | `/tasks/{code}/plan/steps/{id}` | Lead / assignee | Tick a step done/undone |
| GET | `/tasks/{code}/progress` | any | Progress timeline |
| POST | `/tasks/{code}/progress` | Lead / assignee | Post progress report |
| GET/POST/DELETE | `/tokens` | self | Manage own API tokens |
| GET/POST/PATCH | `/users` | Lead | Manage users |

## 8. Code layout and module boundaries
```
prisma/schema.prisma, prisma/seed.ts
src/app/(auth)/login/...          UI: auth
src/app/(app)/...                 UI: pages in section 5
src/app/api/v1/...                thin route handlers: parse -> call service -> respond
src/server/db.ts                  Prisma client                       [shared]
src/server/auth/                  Auth.js config, token auth, guards  [module: auth]
src/server/services/projects.ts   project + task logic                [module: tasks]
src/server/services/plans.ts      plan workflow                       [module: plans]
src/server/services/progress.ts   progress updates                    [module: progress]
src/server/services/brief.ts      AI brief generator                  [module: ai-integration]
src/server/services/tokens.ts     API tokens                          [module: ai-integration]
src/lib/validation/               zod schemas = the API contract      [shared]
src/components/                   UI components                       [shared]
tests/unit, tests/e2e
```
Shared files (`schema.prisma`, `db.ts`, `src/lib/validation`, `src/components/ui`) are changed only with
Team Lead approval once more than one developer is active.

## 9. Delivery milestones
1. **Foundation**: scaffold, Prisma + SQL Server connection, auth, seed Team Lead, app shell
2. **Projects & tasks**: CRUD, board, proposal flow, assignment, scope, dependencies
3. **Plans**: plan editor, steps, submit/review/approve
4. **Progress**: progress form + timeline, dashboard
5. **AI integration**: API tokens, REST v1, brief generator, Copy for AI
6. **Hardening**: tests, e2e smoke, README, `.env.example`

Each milestone ends with tests passing and a progress report.

## 10. Out of scope for v1
Notifications/email, file-conflict warnings between tasks, automatic Git/GitHub or monday.com sync
(branch, ticket link and commits are stored on the task, not fetched), comments/chat,
time tracking, multi-tenant organisations, trading or gifting sticker cards.

## 11. Open questions
- Where is SQL Server running (connection string)?
- Who is building TeamHub itself: only Claude Code, or several developers with module ownership?
- Initial Team Lead account email.
