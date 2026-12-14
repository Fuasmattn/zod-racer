# Zod Racer

A browser game about writing Zod schemas. Each challenge shows a specification —
a TypeScript target type and a short brief — and you write the schema that
satisfies it. Hidden fixtures grade the answer: a row of marks turns blue when a
case passes and red when it does not, and the first failure tells you which
input it was and what your schema did with it.

Two modes:

- **Practice** — the whole course of 100 challenges, untimed, pick any topic.
- **Daily** — one challenge chosen by the UTC date, timed, with a shareable
  result card and a streak.

The course is a 100-day curriculum — ten legs from `z.string()` to recursive
discriminated unions, ordered by the didactic plan in
[`curriculum.md`](curriculum.md).

Everything runs client-side. There is no server, no account, no network call
after the first load. Progress lives in `localStorage`.

The whole game is playable from the keyboard: `⌘↵` runs, `⌘→` and `⌘←` move
between challenges, `⌘H` takes a hint once one is available, and `?` lists
whatever is currently bound. A solve moves focus to the next challenge, so
Enter carries you forward without reaching for the mouse.

## Running it

Requires Node 22+ and pnpm.

```sh
pnpm install          # also runs scripts/build-type-env.ts
pnpm dev              # http://localhost:5173
```

| Script            | What it does                                                 |
| ----------------- | ------------------------------------------------------------ |
| `pnpm dev`        | Vite dev server                                              |
| `pnpm build`      | Rebuild the type environment, typecheck, emit `dist/`         |
| `pnpm preview`     | Serve the built `dist/` on port 4173                          |
| `pnpm typecheck`  | `tsc --noEmit`                                                |
| `pnpm test`       | Vitest, once                                                  |
| `pnpm test:watch` | Vitest, watching                                              |
| `pnpm test:e2e`   | Playwright against a fresh production build                   |

`pnpm test:e2e` builds and previews the app itself, so it does not need a dev
server running. It drives the real Monaco editor and the real grading worker.

### The type environment

`scripts/build-type-env.ts` walks Zod's `.d.ts` files and the TypeScript ES2022
lib chain and writes them to `public/type-env.json` (~850 kB). Two things read
it:

- the grading worker, to resolve `z.infer<typeof schema>` for the inferred-type
  panel;
- Monaco, so `z.` offers real completions and real errors instead of a red
  squiggle under every import.

It runs on `postinstall` and again on every `pnpm build`. If the file is missing
the app still works — the inferred-type panel goes quiet and the editor falls
back to syntax-only checking.

## Deploying

The output is a static bundle. `vercel.json` is set up for Vercel: `pnpm build`,
publish `dist/`, rewrite everything except `assets/` and `type-env.json` to
`index.html` for client-side routing.

Any static host works with the same two rules: SPA fallback to `index.html`, and
serve `/type-env.json` as-is.

## Authoring a challenge

A challenge is one markdown file in `content/challenges/<leg>/<day>-<slug>.md`
— frontmatter for the metadata, sections for the spec, and three ` ```ts `
fences for starter, fixtures and solution. `scripts/build-challenges.ts`
compiles the directory into typed modules under `src/challenges/generated/`
(gitignored; rebuilt by `pnpm gen`, and automatically before `dev`, `test`,
`typecheck` and `build`). The markdown is the source of truth; the generated
TypeScript is what `tsc` and the tests validate, so the friendlier format
costs no safety. The solution fence becomes a `*.solution.ts` module that the
tests use and the browser never sees.

The full format, the harness rules, and the voice guide live in
[`authoring.md`](authoring.md). The fast validation loop while writing is

```sh
pnpm exec tsx scripts/check-challenges.ts content/challenges/02-strings
```

which runs the semantic rules per file, no build step involved. The course
order is the lexicographic file order — day numbers are three digits for
exactly this reason — and each leg's directory must stay one contiguous topic.

### Where the challenges come from, and what pins them

Every challenge in the bank is written by hand against **Zod 4.6.7**, the
version in `package.json` (the build step only transposes the markdown into
TypeScript — no content is generated or scraped), so the thing that keeps a
challenge honest is `api`.

`api` lists the Zod API the challenge teaches, as paths from `z`:
`z.string().min`, `z.object().refine`, `z.discriminatedUnion`. A segment ending
in `()` is called, a bare segment is read, and `tests/references.test.ts`
resolves every path against the installed library. A Zod upgrade that renames
or removes one of them fails the suite rather than leaving the bank quietly
teaching an API that no longer exists. That test also guards itself: it asserts
that a made-up path does throw, so a resolver that silently passed everything
would be caught.

`docs` is for humans — the zod.dev pages a player can read instead of spending
a hint. Those URLs are checked for shape only. Fetching them would make the
suite depend on a website being reachable, and a moved anchor is not a reason
to fail a build; `api` is what actually holds the line.

Rules the test suite enforces for you (`tests/challenges.test.ts` and
`tests/references.test.ts`):

- the reference solution passes every one of its own fixtures;
- the starter code does **not** pass — otherwise the challenge is already
  solved;
- `z.any()` fails at least one fixture — otherwise the fixtures are not
  airtight and a non-answer would score;
- no fixture can be graded both ways (passing whether a schema accepts or
  rejects it);
- ids are unique, there is exactly one solution file per challenge and no
  spares, there are at least four fixtures with at least one of each verdict,
  there are exactly three non-empty hints, and `errorContains` only appears on
  fixtures marked `invalid`;
- every challenge says both what it accepts and what it rejects — one list
  without the other hides half the spec;
- every `api` path resolves against the installed Zod, and every `docs` URL is
  an https zod.dev link, distinct within its challenge;
- each topic's challenges stay contiguous and match the spans the course draws.

Write the three hints to escalate — nudge, mechanism, answer. Nothing enforces
that; it is the convention the bank follows.

Fixture notes:

- `output` is only read when `expect: 'valid'` **and** the key is present. Omit
  it and any parsed value is accepted, which is what lets `z.string().min(1)`
  and `z.string().nonempty()` both pass.
- `errorContains` matches case-insensitively as a substring, so a challenge
  about a custom message tests the message, not its punctuation.
- `description` is shown next to a failing mark. Write it as the reason the case
  exists ("a space is a character"), not as a restatement of the input.

Adding a challenge changes the daily rotation: the picker shuffles ids
deterministically and round-robins through them, so a new entry lengthens the
cycle and moves the ids after it.

## How it is put together

```
src/game/
  grader.ts         pure: fixture + parse outcome -> pass/fail + a reason
  execute.ts        transpile the player's TS, build the schema, grade it
  infer.ts          z.infer extraction over an in-memory ts.Program
  runner.worker.ts  the two above, inside a Web Worker
  runner.client.ts  one in-flight run, 2s timeout, terminate and respawn
  daily.ts          date -> challenge id, and the daily number
  persistence.ts    localStorage, validated on read
  share.ts          the result card's text, and parsing it back
```

The split is deliberate. `grader.ts` has no Zod import and no Worker, so its
rules are testable as data. `execute.ts` is the worker's whole job but is
Worker-free, so it runs under Vitest in Node. `runner.client.ts` talks to a
narrow `RunnerWorkerLike` interface, so timeout, respawn and stale-reply
behaviour are unit-testable against a fake.

A schema that never terminates is the expected case, not an edge case: the
client kills the worker after 2 seconds, says so, and spawns a new one.

### The racer

```
src/racer/
  motion.ts     pure state machine: speed, damage, and the four triggers
  model.ts      the ZR-1, built in code; every mesh tagged with a role
  blueprint.ts  how it is drawn: sheet inks, role -> material, world palette
  effects.ts    ground, roadside, streaks, sparks, smoke, binder, tethers
  scene.ts      renderer and frame loop; turns motion state into pictures
  Racer.tsx     React wrapper; lazy-loads three.js, exposes trigger()
```

The ZR-1 is a podracer-style ship: two engines towing a cockpit pod. The
application drives it with four events — `launch` (new challenge), `hit`
(failed run), `boost` (cleared) and `stall` (timed out) — through the handle
`<Racer>` exposes. All behaviour lives in `motion.ts`, which has no three.js in
it and is tested under Node (`tests/racer-motion.test.ts`). three.js is only
downloaded when a racer mounts.

It is drawn as a blueprint in the sheet's own inks and follows the light/dark
theme. It is not on the game screens yet — where it belongs is still open. The
bench at `/lab` (unlinked) shows it with every trigger: `l h b s` fire them,
`r` resets.

Design direction and layout decisions are in [`design/`](design/); the MVP plan
is in [`agents/plans/`](agents/plans/).
