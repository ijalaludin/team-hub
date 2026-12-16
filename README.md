# TeamHub

Records tasks and enhancements, keeps an approved plan for each, and tracks progress so developers
can work in parallel with their own AI tools. Design and scope: `docs/BLUEPRINT.md`.

## Run locally
```
npm install
npm run dev          # http://localhost:3000
```
Other scripts: `npm run build`, `npm run typecheck`, `npm run check:mock`.

## Current state
App shell preview running on mock data (`mock/*.json`, see `mock/README.md`). No login or database yet:
every page renders as the seeded Team Lead. Only the Overview page is built; other sections show
which milestone builds them.

## Theme
Tokens live in `src/app/globals.css` (`:root` for light, `[data-theme="dark"]` for dark).
The sun/moon toggle stores the choice in `localStorage` and falls back to the system setting.
