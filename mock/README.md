# Mock data

JSON files that follow the data model in `docs/BLUEPRINT.md` section 4. They feed the UI before
SQL Server is connected and become the Prisma seed later.

The files here start empty apart from one Team Lead, Aisha Rahman (`lead@teamhub.local`, password
`teamhub-demo`). The full demo set lives in `demo/`; copy those files over these to bring it back.
Everything below about demo tokens and coverage describes `demo/`.

| File | Table(s) | Notes |
|---|---|---|
| `users.json` | User | `passwordHash` is bcrypt of the shared demo password `teamhub-demo` (mock only) |
| `projects.json` | Project, Repository | `repos` is an embedded array (name, url, defaultBranch). Older files with a single `repoUrl` + `defaultBranch` are upgraded on read to one repository named after the URL |
| `tasks.json` | Task, TaskScope, TaskDependency | `repoIds`, `scope` and `dependsOn` are embedded arrays, flattened at seed time (TaskRepository, TaskScope, TaskDependency); owned paths are `repo:path` (plain paths in older files get the project's first repository); `branch` must contain the task code, `mondayUrl` is the monday.com item |
| `commits.json` | TaskCommit | Commits recorded against a task; message must mention the task code, branch must be the task's branch; optional `repoId` (one of the task's repositories, default its first) |
| `plans.json` | Plan, PlanStep, PlanFile | `steps` and optional `files` (`{ path, content }`, standard layout in `src/lib/planFormat.ts`) embedded |
| `progress.json` | ProgressUpdate | |
| `tokens.json` | ApiToken | Demo tokens below; only their sha256 hash is stored |
| `cards.json` | Card | Coworker sticker catalog (20 starter placeholders); chests are earned in the app, not stored here |

Demo API tokens (mock only, never use in a real environment):
- Daniel (`usr_dev1`): `th_dev1demo_8f2k4m9q7x1z`
- Marcus (`usr_dev3`): `th_dev3demo_r5t8w2y6u0p3`
- Aisha (`usr_lead`): `th_leaddemo_k3v9n1b7c5x2` (`th_leadold_…` is revoked)

The data covers every task status, every plan status, both progress sources, a blocked task with a
dependency, an unassigned proposal from a developer, and an inactive user.

## Sticker card art

Cards show a placeholder silhouette until they have art. To add art for a card:
1. Save a square image with a transparent background (PNG, about 512×512) as `public/cards/<slug>.png`,
   using the card's `slug` from `cards.json`.
2. Set that card's `imagePath` to `"/cards/<slug>.png"`.
3. Run `npm run check:mock` (it fails if the file is missing) and reload the page.

Rename or rewrite the starter cards freely (`name`, `title`, `flavor`, `series`); keep at least one card of
every rarity. Set `userId` on a card that portrays a real team member.

Check consistency after editing:
```
node scripts/check-mock.mjs   # checks mock/*.json, not demo/
```
