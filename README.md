# zod.racer()

Practice Zod by writing it. A hundred challenges, one a day, each asking for a
schema and judging it against fixtures the way Zod itself would.

Everything runs in the browser. There is no backend, no account, and no data
leaves the device — the TypeScript compiler, the grader and the fixtures all
ship with the page, and once the service worker has precached them the whole
game works offline.

## Running it

Needs Node 24 and pnpm 10.33 (`corepack enable` picks up the pinned version
from `package.json`).

```sh
pnpm install   # also generates the challenge bank and the type environment
pnpm dev       # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server, regenerating the course first |
| `pnpm build` | Type environment, course, `tsc -b`, Vite build, service worker |
| `pnpm preview` | Serve the built app |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Unit suite (Vitest) |
| `pnpm test:e2e` | Browser suite (Playwright, against the built app) |
| `pnpm gen` | Rebuild the generated course only |

## How the course is built

The challenges are written as Markdown in `content/challenges/`, one file per
challenge: front matter naming the Zod API it exercises and the docs it links,
then the brief, the accept and reject rules, the starter, the fixtures, the
hints and a reference solution.

`scripts/build-challenges.ts` compiles those into
`src/challenges/generated/` (gitignored — generated on install). Edit the
Markdown, never the output, and run `pnpm gen`.

`tests/references.test.ts` resolves every API path in every challenge against
the installed Zod, so a challenge naming a method that no longer exists fails
the suite rather than reaching a player.

## Tests

The unit suite is table-driven and fast — 1350 assertions in about two
seconds — and covers the grader, the course rules, persistence, the daily
rotation, the shortcut catalogue and a WCAG AAA contrast guard over the
palette in `src/index.css`.

The browser suite runs against the production build, not the dev server,
because the worker chunk and `type-env.json` resolve differently under hashed
assets and that difference is the thing worth smoke-testing. It covers the
grade-and-persist path, hint unlocking, draft recovery, the daily share card,
offline grading, and keyboard routes through the course.

## A note on the challenges

An AI model wrote the challenge text and fixtures. They were reviewed, and
`tests/references.test.ts` pins their API claims to the installed library, but
they are not always correct. Where a fixture disagrees with Zod, Zod is right
and the challenge is a bug — the in-game About panel links to the issue
tracker for exactly that.

## Licence

MIT. See [LICENSE](LICENSE). Covers the code and the challenge content alike.
