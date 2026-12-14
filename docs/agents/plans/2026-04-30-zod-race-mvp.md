---
date: 2026-04-30T12:59:06+00:00
git_commit: (initial — no commits yet)
branch: main
topic: "Zod Race MVP"
tags: [plan, foundation, runner, practice-mode, daily-mode]
status: approved
---

# Zod Race MVP Implementation Plan

## Overview

Build Zod Race as a fully static browser game: Vite + React + TypeScript, Monaco editor, and a Web Worker that transpiles user-written TS with the TypeScript compiler and grades the resulting Zod schema against hidden fixtures. The MVP ships **Practice** and **Daily** modes with hand-authored challenges across Tiers 1–3.

## Current State Analysis

The repo contains only `Zod Race — Game Design Outline.md` and a `.git` directory. No package.json, no source, no tooling. This is a true greenfield build, so the plan covers initial scaffolding through to a deployable MVP.

## Desired End State

A static site, hosted on Vercel (or equivalent), where a player can:

- Pick a topic in **Practice** and work through challenges with green/red fixture feedback, hints after failures, and an inferred-type vs target-type diff panel.
- Solve the **Daily** challenge (deterministic per UTC day), see their attempts and time, copy a Wordle-style share string, and accumulate a local streak.
- Use the app on desktop browsers (Chrome/Firefox/Safari current). No accounts, no backend, no leaderboards.

The build is type-checked, the challenge bank is type-checked at build time (so a malformed challenge fails CI), and a single Playwright smoke test covers the golden path.

## What We're NOT Doing

- Sprint and Survival modes
- Tier 4 (recursive, discriminated unions, pipe, branded, codecs) and Tier 5 (real-world puzzles) content
- XP, levels, cosmetic themes, profile badges
- Weakness drill / topic-mastery analytics
- Accounts, cross-device sync, server-side state
- Leaderboards (Sprint/Survival depend on this — both deferred)
- AI-generated challenges / "infinite mode"
- Mobile-first layout (desktop-first; mobile can be ugly but functional)
- Server-rendered share pages (share string copy-to-clipboard only)

## Design Direction

Working mockup: `docs/design/sheet-mockup.html`. Open it directly in a browser. The switcher at the bottom right steps through all five states (start, coach, play, results, solved) and the ☾ button in the masthead toggles light/dark — both are mockup scaffolding, not part of the design. The ASCII wireframes below are a summary; the HTML is the source of truth.

**Concept — cyanotype spec sheet.** The player is writing a specification and the hidden fixtures are the test report. The UI is one continuous drafting sheet on a measured grid, not a stack of cards. Every coding-practice site on the internet is a dark terminal with an acid-green pass state; this is deliberately the opposite, and it is closer to what the product actually is.

**Two themes. Light is the default; dark is a toggle.** Light-first is what makes this read as a drafting sheet rather than another dark terminal, and it is what makes the solve flip work. Dark is first-class, not an afterthought — most players will switch to it and live there.

```
                LIGHT (default)   DARK
--paper         #E9EEF2           #102A3D    sheet stock
--grid          #DDE7EE           #17384F    measured substrate; must whisper
--rule          #AFC4D2           #2A5876    structural divisions
--rule-sp       #CAD9E4           #1E445F    secondary rules (ledger rows)
--surface       #FBFDFE           #0A1E2D    the editor — flat, no grid
--ink           #123A5A           #DAE7F0    primary text. No black, ever.
--ink-mid       #52799A           #8AAAC2    secondary text
--ink-dim       #90ACC2           #5B7E99    tertiary, and not-yet-run marks
--pass          #15618F           #5BA8D8    fixture passed
--fail          #B4293B           #E8707F    red pencil — failures and annotations
```

**Pass is blue, fail is red.** Inverting the expected green is load-bearing, not decorative: red pencil is the drafting convention for a correction, and blue/red stays distinguishable under protanopia and deuteranopia where green/red collapses. Do not "fix" this to green later.

**Type** — Martian Mono (UI, wordmark, verdict; wide and mechanical, reads as *measured*) and Spline Sans Mono (editor and fixture data; normal width so schemas don't wrap). Two families, both mono. Display weight comes from scale and the flip, not from a third face.

**Full bleed, no island.** The sheet is the page: `100vh`, no outer margin, no centered max-width container. An inset sheet floating on a background reads as a widget; this has to read as the surface you are working on.

**One page-wide fade, no local fades.** The grid is painted once on a full-bleed `.app::before` and masked with a single diagonal gradient — full strength at the top left, receding to about 18% at the bottom right. It reads as a sheet catching light. Regions never get their own gradient: an earlier version faded the grid out locally across the editor's left edge and it read as a smudge rather than a surface.

**The editor is a different material, with a hard edge.** Flat `--surface`, no grid, separated by a 1px rule and carrying a 2px `--pass` rule down its left edge. The boundary between the specification and your answer should be a clean seam, not a blur.

**The editor is the hero.** ~68% of the workspace, on the brightest (light) or deepest (dark) surface, with a 2px `--pass` rule down its left edge marking it as the live surface. The spec pane is quiet and gridded at ~32%. Nothing else competes for attention.

**Layout — decided.** Masthead, then the workspace (rail, spec, editor), then the track, then the ledger. Four stacked bands, full bleed, divided by rules.

Four alternatives were built and rejected: a centred fixed-measure column (`stack`), full-width bands with a compressed spec (`split`), a draggable tracing slip over a full-bleed editor (`overlay`), and the plain side-by-side baseline (`panes`). `overlay` is the one worth naming explicitly as a dead end — it reintroduces the floating island the design had already rejected, hides the spec behind your own code, and flattens the editor into an undifferentiated void.

The underlying problem: a typical challenge is a five-line type and a five-line schema, so a 900px-tall viewport is mostly empty, and zooming or bumping the font size is not an acceptable answer. Giving the reclaimed band to the track converts dead space into content that earns it. Note that an editor is empty until you type — that part is not a layout bug, and padding it out with ornament would be.

**Structure** — a left **title block** rail (56px) carries challenge number, tier, attempts, and topic set vertically, the way a drawing sheet does. This replaces a dot-joined `TIER 2 · COMPOSITION · 03/07` meta strip, which is generic chrome. Hint access lives at the foot of the rail once unlocked, so the ledger stays pure evidence. Left-aligned throughout; only the start screen and the verdict are centered.

**The ledger stays collapsed until there is evidence.** Before the first Run it is a single 42px bar — four outline marks, "4 cases ready," "not run yet." After a Run it expands to one row per fixture. The proof surface earns its space rather than occupying it by default.

**Three mark states**, all legible in greyscale and under colorblindness:

```
■  filled    passed
▨  hatched   failed  (45° red hatch — a section-drawing convention)
□  outline   not run yet
```

In-app only. The Daily share string still uses 🟩/🟥, because that is what renders in a tweet.

**The race is distance, not speed.** This was considered and rejected: a clock, a par time, a pace gauge, personal bests. The point of the game is that you solve it at all — taking longer or looking something up is fine, because the product is learning. A visible timer turns that into a stopwatch and corrupts the loop, which is the same reason the design doc makes Practice untimed. **Do not reintroduce a timer into Practice.** (Daily already records a time for its share string; that is a result, not an instrument on screen while you work.)

What the name earns instead is **the course** — a row of slabs showing how far *you* have come, against nobody.

Six treatments were built and rejected on the way here: bar-chart rows (one lane per tier), a straight road of dots, a compact odometer, a top-down serpentine circuit with 180° hairpins, a hill-climb elevation, and tinted tier zones. The charts did not read as a course; the serpentine needed a drawn road plus a separate legend and the wrapping was fussy. What survived is the plainest thing on the list.

**There is no vehicle and no finish flag.** Both were built, iterated several times (plan-view car, ring-wheel side elevation, and a full open-wheel elevation with the bodywork split so the hub cut-outs stayed open) and then cut. Each version was either illegible at 50px or, once legible, read as a sticker pasted onto a drafting sheet — a cartoon in a document that has no other cartoons. **Do not reintroduce a car, a flag, a driver, or any other mascot.** The race is in the name and in the shape of the row; it does not need a protagonist.

> **2026-12-04 — partly lifted.** The app is now **Zod Racer**, a nod to the podracer, and the owner asked for a vehicle. The ZR-1 (`src/racer/`) is a procedural three.js racer with triggerable `launch` / `hit` / `boost` / `stall` animations, drawn as a blueprint in the sheet's own inks — toon and cinematic styles were built and compared on the bench, and blueprint was chosen. For now it lives only on the unlinked bench at `/lab`; where it joins the sheet is still to be found. The rule above still holds for the game screens until then, and the reasons it was written — legibility at small size, a sticker on a drafting sheet — are the bar any placement has to clear.
>
> **2026-12-04, later — the racer became a game, but a hidden one.** `src/race/` is a full single-player canyon sprint against the clock — Rapier physics, a fixed procedural course, checkpoints and splits, blueprint canyon — reached only by running `z.literal("podrace")` in any challenge (see `src/race/trigger.ts`). It is a full-screen takeover above the sheet; the sheet stays mounted and inert, Esc returns with the code intact, and the attempt is never counted or graded. Nothing on the game screens links to it, so the no-mascot rule for the sheet is still unbroken. Silent by design: audio was built and then removed on the owner's instruction.

- **There is no drawn track either.** The challenges *are* the course — one slab per challenge on a ground rule. Nothing is spent on road graphics.
- **Three states, and no fourth.** Laid (`--pass` fill), in play (hairline becomes full `--ink`, 1.4px), plotted ahead (`--ink-dim` hairline). The frontier is the boundary between fill and outline; nothing else has to mark it.
- **Every slab is drawn, at one pitch.** No slab is skipped or resized. Uneven segments were tried and rejected — an uneven row reads as a chart with a bug in it.
- **Tiers label themselves with dimension lines.** Under the ground rule, each tier gets a span with end ticks and a centred `primitives 5/5` caption — a drafting dimension, which is exactly the convention for "this run of things is called that." This replaced a legend sitting beside the course; the labels belong on the thing they label.
- Geometry: 26px pitch, 20×13 slabs with the row top at y=3, ground rule at y=16, dimension line 13px below that, caption 14px below the dimension. The whole band is 47px tall against a 393px-wide course of 15.

**Scaling caveat.** At the MVP's 15 challenges this is one comfortable row. Tiers 4 and 5 push the bank past 40, and a single row will run out of width. Resolve that then by shrinking the pitch, showing the current tier plus its neighbours, or letting the band scroll horizontally — not by reintroducing wrapping, which was tried and is worse.
- On solve, the verdict screen repeats the row in miniature with the slab just earned ringed (`outline` + 2px offset) — a single mark lighting up in context. That is the progress beat.
- State is per-browser `localStorage` for the MVP. No accounts, no server, no comparison to other players.

Deliberately avoided: cars, chequered flags, speedometers, lap counters, podiums, anything with motion blur. Racing *vernacular* fits a drafting sheet; racing *iconography* wrecks it — which is what the car iterations proved the long way round.

**Racer name — inline, never a gate.** The racer gets a generated handle (`racer 7f3a`) shown at the end of the track, rendered as a dashed-underline button that renames in place on click. No name prompt on the start screen, no modal, no required field; someone who never clicks it never notices. The idea of asking for a name *inside a challenge* (a `z.literal("<your name>")` puzzle) does not work and should not be attempted: fixtures are static and shared — Daily is the same challenge for everyone on a given UTC day — so a challenge whose correct answer varies per player breaks the one invariant the grader depends on.

**Onboarding** — a start screen on first visit (the loop in one sentence, one worked example of `z.string()` going green, `start` / `I've played before`), then red-pencil **margin annotations** on challenge 1 pointing at spec, editor, and ledger. The annotations are in-flow block elements with a left `--fail` rule, never absolutely-positioned floaters — floaters land on top of content at the wrong viewport size. Both are shown once and never again.

**The one bold moment** — on solve, the whole sheet flips to the opposite theme (light → cyanotype negative, dark → paper) and the fixture marks stamp in 80ms apart. This is the actual cyanotype process, it costs no extra palette, and it is the celebration the design doc asks for. Nothing else on the page animates unprompted. Respect `prefers-reduced-motion`.

**Rules for Phase 1 onward**

- No cards, no `box-shadow`, no border-radius. Divisions are rules on the grid.
- No black and no green. If a component arrives with `#0B0B0B` or an emerald success state, it has not been re-themed.
- No all-caps field labels and no `→` appended to buttons. Position and count identify a region; the ledger needs no `FIXTURES` label.
- Density is a feature. These are working developers, not onboarding users.
- Every region that scrolls needs `min-height: 0`. Grid and flex items default to `min-height: auto` and refuse to shrink below their content, which silently overflows the workspace row on top of the ledger. This bit the mockup; it will bite the React build.

**Copy** — plain, active, never apologetic. Failures give direction: "Should have been rejected. Your schema accepted it." Timeout: "Your schema didn't finish. Something in it loops forever." Empty: "Nothing run yet. Four cases are ready." Solve verdict: "Cleared."

## UI Mockups

### Practice mode — main view

```
┌─────┬────────────────────────────────────────────────────────────────┐
│     │  ZOD RACE                                    practice  daily   │
│ 03  ├────────────────────────────────────────────────────────────────┤
│ /07 │                               │                                │
│ ──  │  type User = {                │  import { z } from "zod"       │
│  2  │    id: string                 │                                │
│ tier│    email: string              │  export const schema = z.object│
│ ──  │    age?: number               │    id: z.string(),             │
│  2  │  }                            │    email: z.string().email(),  │
│ try │                               │  })▌                           │
│ ──  │  — email has to look like     │                                │
│  c  │    an email                   │                                │
│  o  │  — age, when it is there,     │                                │
│  m  │    is zero or more            │                     [ run ⌘↵ ] │
│  p  ├───────────────────────────────┴────────────────────────────────┤
│  .  │                                                 3 of 4 pass    │
│     │  ■  { id: "u_1", email: "a@b.co" }                             │
│     │  ■  { id: "u_1", email: "a@b.co", age: 30 }                    │
│     │  ▨  { id: "u_1", email: "a@b.co", age: -1 }                    │
│     │     Should have been rejected. Your schema accepted it.        │
│     │  ■  { id: "u_1", email: "not-an-email" }                       │
├─────┼────────────────────────────────────────────────────────────────┤
│     │  target  { id: string; email: string; age?: number }           │
│     │  yours   { id: string; email: string }                         │
│     │          + age?: number                                        │
└─────┴────────────────────────────────────────────────────────────────┘
```

The rail is the title block: challenge number, tier, attempts, topic (set vertically). Hint access lives in the rail once unlocked, so the ledger stays pure evidence.

### Daily mode — solved screen

The sheet flips to cyanotype negative. The rail and both panes drop away; only the masthead stays, so the inversion itself signals the state change.

```
┌────────────────────────────────────────────────────────────────┐
│  ZOD RACE                                    practice  daily   │   white on
├────────────────────────────────────────────────────────────────┤   --ink
│                                                                │
│                         Cleared                                │   ← Martian Mono,
│              Zod Race #142. Two tries, 0:47.                   │     clamp(38px,9vw,72px)
│                                                                │
│                    ■   ■   ■   ■                               │   ← stamp in, 80ms apart
│                                                                │
│              ⚡ 6 day streak                                   │
│                                                                │
│          [ copy result ]      [ back to practice ]             │
└────────────────────────────────────────────────────────────────┘
```

Clipboard payload keeps emoji, since that is what renders outside the app:

```
Zod Race #142 — 0:47, 2 attempts ⚡
🟩🟩🟥🟩
🟩🟩🟩🟩
```

## Architecture and Code Reuse

### Stack

- **Vite 7** + **React 19** + **TypeScript 5.x** (strict)
- **Tailwind CSS 4** + **Radix primitives** (via shadcn, but see Design Direction — the generated components must be re-themed to the sheet tokens, not shipped with shadcn's default palette, radii, or shadows)
- **Monaco editor** via `@monaco-editor/react` for the code surface
- **Zod 4.1** as the target library players write against
- **Vitest** for unit tests; **Playwright** for one E2E smoke test
- **TypeScript compiler API** (`typescript` package) in the worker — `ts.transpileModule` for TS → JS, and the full program API for `z.infer` extraction → string. One compiler, both jobs; no esbuild-wasm.

### Runner architecture

```
  ┌──────────────────┐    postMessage    ┌────────────────────────────────┐
  │   React UI       │ ────────────────▶ │  Web Worker (runner.worker.ts) │
  │  (editor + run)  │ ◀──────────────── │  long-lived; respawned only    │
  └──────────────────┘  fixture results  │  after a timeout               │
         │                               │                                │
         │                               │  1. ts.transpileModule(source) │
         │  terminate() + respawn        │     → CommonJS JS text         │
         │  on 2s timeout                │  2. new Function('z',          │
         └──────────────────────────────▶│     'exports', 'require', js)  │
                                         │     read exports.schema        │
                                         │  3. for each fixture, run      │
                                         │     schema.safeParse(input)    │
                                         │  4. ts.createProgram to extract│
                                         │     z.infer<typeof schema>     │
                                         │  5. return fixture grid +      │
                                         │     inferred-type string       │
                                         └────────────────────────────────┘
```

**Execution model**: one long-lived worker, reused across Runs. The client races each Run against a 2s timer; on timeout it calls `worker.terminate()` and spawns a replacement for the next Run. A player can trivially write a non-terminating schema (`z.string().refine(() => { while (true) {} })`), and without termination that hangs grading with no recovery path.

Reuse rather than per-Run spawn matters because of step 4: the Phase 2 type extraction builds a `ts.Program` over the whole Zod `.d.ts`, which is expensive to set up and cheap to reuse (pass the previous program as `oldProgram` for incremental re-check). Per-Run spawn would pay that cost every time.

Reuse is safe here because there is no worker-global state to bleed between Runs — each Run transpiles to a fresh `exports` object and evaluates through `new Function`, so nothing is written to `self`.

**Module format**: `ts.transpileModule` with `module: ts.ModuleKind.CommonJS`. The user's `export const schema` emits as `exports.schema = ...` and their `import { z } from "zod"` emits as `require("zod")`. The worker evaluates via `new Function('z', 'exports', 'require', js)`, passing a `require` stub that returns `{ z }`, then reads `exports.schema`. No bundler, no IIFE/globalName dance, no global cleanup.

**Zod runtime**: the worker imports `zod` directly (`import { z } from 'zod'`). Vite bundles it into the worker chunk at build time. No `public/zod.bundle.js`, no runtime fetch, no virtual-module plugin.

**Zod types (Phase 2 only)**: the TypeScript compiler API needs `.d.ts` files, not runtime JS. We pre-bundle Zod's declarations into a single `public/zod.d.ts` using `dts-bundle-generator` at install time. The worker fetches this once and registers it in an in-memory `CompilerHost` so `import { z } from "zod"` type-resolves cleanly inside the user's source. This is the only Zod artifact that needs fetching — the runtime comes from the bundle.

**Fixture equality**: `grader.ts` uses a small recursive deep-equal that handles `Date` (compare via `.getTime()`), `Map`/`Set`, plain objects, and arrays. Imported helper, not inlined per-call.

### Challenge format

Challenges live as TS files under `src/challenges/`, each exporting a typed `Challenge` object. Static imports in `src/challenges/index.ts` collect them into the bank — this means a malformed challenge fails the type-check, not at runtime.

```ts
// src/challenges/types.ts
export type Fixture = {
  input: unknown;
  expect: 'valid' | 'invalid';
  output?: unknown; // for 'valid', the expected parsed result
  description?: string;
};
export type Challenge = {
  id: string;          // stable, used for daily picker hash
  tier: 1 | 2 | 3;
  topic: 'primitives' | 'composition' | 'behavior';
  prompt: string;      // markdown
  targetType?: string; // TS source, displayed beside prompt
  starterCode: string; // pre-seeded into editor
  fixtures: Fixture[];
  hints: [string, string, string]; // exactly 3
};
```

**Solutions for testing**: each challenge has a sibling `<id>.solution.ts` exporting `export const schema = ...`. `src/challenges/index.ts` does NOT import these — it only imports the challenge definition files. Tests load solutions via `import.meta.glob('../src/challenges/**/*.solution.ts')`, so they never reach the production bundle.

### File tree

```
zod-race/
├── package.json                               # deps + scripts
├── vite.config.ts                             # Vite + worker plugin + Monaco
├── tsconfig.json                              # strict
├── tailwind.config.ts
├── playwright.config.ts
├── index.html
├── public/
│   └── zod.d.ts                               # bundled Zod declarations (Phase 2)
├── scripts/
│   └── build-zod-dts.ts                       # rolls up Zod .d.ts (Phase 2)
├── src/
│   ├── main.tsx                               # React root + router
│   ├── App.tsx                                # route shell (Practice | Daily)
│   ├── routes/
│   │   ├── practice.tsx                       # topic/tier picker + challenge view
│   │   └── daily.tsx                          # daily challenge view
│   ├── game/
│   │   ├── runner.worker.ts                   # the worker (Phase 1)
│   │   ├── runner.client.ts                   # spawn-per-run + timeout wrapper
│   │   ├── grader.ts                          # fixture comparison logic
│   │   ├── daily.ts                           # UTC date → challenge id
│   │   ├── share.ts                           # share-string format
│   │   └── persistence.ts                     # localStorage wrapper
│   ├── editor/
│   │   ├── MonacoEditor.tsx                   # configured Monaco
│   │   └── theme.ts                           # editor color theme
│   ├── components/
│   │   ├── ChallengeView.tsx                  # prompt + editor + results
│   │   ├── ResultsGrid.tsx                    # fixture pass/fail rows
│   │   ├── TypeDiffPanel.tsx                  # target vs inferred (Phase 2)
│   │   ├── HintButton.tsx                     # 3-tier hint reveal (Phase 2)
│   │   └── ShareCard.tsx                      # daily result + copy (Phase 3)
│   ├── challenges/
│   │   ├── types.ts                           # Challenge + Fixture types
│   │   ├── index.ts                           # static imports → bank (no .solution.ts)
│   │   ├── t1-primitives/                     # ~5 challenges + .solution.ts (Phase 2)
│   │   ├── t2-composition/                    # ~7 challenges + .solution.ts (Phase 2)
│   │   └── t3-behavior/                       # ~3 challenges + .solution.ts (Phase 2)
│   ├── ui/                                    # shadcn primitives
│   └── lib/
│       └── utils.ts                           # cn(), tiny helpers
├── tests/
│   ├── grader.test.ts                         # Vitest (Phase 1)
│   ├── runner.test.ts                         # worker pipeline integration (Phase 1)
│   ├── challenges.test.ts                     # bank validity + reference solutions (Phase 2)
│   ├── hints.test.ts                          # hint state machine (Phase 2)
│   ├── inferred-type.test.ts                  # z.infer extraction (Phase 2)
│   ├── share.test.ts                          # round-trip share string (Phase 3)
│   ├── daily.test.ts                          # determinism by date (Phase 3)
│   ├── persistence.test.ts                    # streak + localStorage (Phase 3)
│   └── e2e/
│       ├── practice.spec.ts                   # Playwright smoke — Practice (Phase 3)
│       └── daily.spec.ts                      # Playwright smoke — Daily (Phase 3)
└── docs/
    ├── agents/plans/2026-04-30-zod-race-mvp.md  # this file
    └── README.md                              # build/run/deploy instructions (Phase 3)
```

## Performance Considerations

- **First Run latency**: dominated by parsing the `typescript` + `zod` worker chunk (~3MB minified). Spawn the worker on app mount so it is warm by the time the user clicks Run.
- **Per-Run latency target**: < 250ms for typical challenges (transpile + 5–20 fixture evaluations). `ts.transpileModule` on a 5-line file is ~10–30ms. The transpiled JS is evaluated once and the resulting schema reused across all fixtures in that submission.
- **Type extraction (Phase 2)**: `ts.createProgram` over Zod's bundled `.d.ts` is the slowest step. Build the `CompilerHost` and fetch `zod.d.ts` once per worker lifetime, and pass the previous program as `oldProgram` on each Run. If extraction still pushes a Run past the target, return the fixture grid first and post the inferred type as a follow-up message — the panel is guidance, not grading, so it is allowed to lag.
- **Timeout respawn cost**: after a terminate, the next Run pays worker startup plus a fresh `ts.Program`. Acceptable — it only happens when the player wrote a non-terminating schema.
- **Monaco bundle size**: load Monaco lazily (dynamic import) so the route shell paints fast. Note Monaco ships its own TypeScript copy for IntelliSense — it is a separate chunk from the worker's, and that duplication is accepted (reusing Monaco's TS worker for grading would couple the grader to editor lifecycle and lose terminability).
- **Fixture re-runs**: fixtures don't change between attempts, so we don't memoize across submissions — the user changes their schema each time.

## Migration Notes

N/A — greenfield project. Each phase produces a runnable build; no data migrations.

---

## Phase 1 — Foundation & End-to-End Runner

Stand up the project skeleton and prove the runner architecture works for one hardcoded challenge. By the end of this phase, a developer can run `pnpm dev`, write `z.string().min(1)` in the editor, hit Run, and see fixture rows go green/red.

**Tasks**:

- [ ] Scaffold via `pnpm create vite zod-race-app --template react-ts`, then move generated files into the existing repo root. Add Tailwind 4, shadcn/ui (button, card, dialog, tabs), Zod 4.1, `@monaco-editor/react`, `monaco-editor`, `typescript`, Vitest. (`dts-bundle-generator` arrives in Phase 2 with the type panel.) Set `tsconfig.json` to `strict: true`, `moduleResolution: "bundler"`.
- [ ] Configure `vite.config.ts`: React plugin, worker `format: 'es'`, Monaco worker assets (`editor.worker`, `ts.worker`) registered via `monaco-editor/esm/vs/editor/editor.worker` imports. Lazy-import Monaco from the route shell so the initial bundle stays small.
- [ ] Create `index.html`, `src/main.tsx`, and a minimal `src/App.tsx` rendering a single hardcoded challenge view. No router yet.
- [ ] Build `src/editor/MonacoEditor.tsx`: TS language enabled, dark theme, fixed `import { z } from "zod"; export const schema = z.` starter line, height fills its container.
- [ ] Implement `src/game/runner.worker.ts`:
  - Static imports: `import * as ts from 'typescript'` and `import { z } from 'zod'`. No runtime fetching.
  - On `{ type: 'run', source, fixtures }`: transpile via `ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } })`. Treat a non-empty `diagnostics` array as a compile error.
  - Evaluate: `new Function('z', 'exports', 'require', outputText)(z, exports, () => ({ z }))` against a fresh `exports` object, then read `exports.schema`. Return a `runtimeError` if `schema` is absent or has no `safeParse`.
  - For each fixture, call `schema.safeParse(input)` and pass `(fixture, parseResult)` to `grade()`. Post back the result array.
  - Handle compile errors (return `{ kind: 'compileError', message }`).
  - Handle runtime/eval errors (return `{ kind: 'runtimeError', message }`).
- [ ] Implement `src/game/runner.client.ts`: typed wrapper with a single async `runSchema(source, fixtures)` API.
  - Holds one long-lived worker, spawned lazily and reused across calls. Export a `prewarm()` called once on app mount.
  - Races each run against a 2000ms timer. On timeout: `worker.terminate()`, drop the reference so the next call spawns a replacement, and resolve `{ kind: 'timeout' }` so the UI can show "your schema didn't finish — infinite loop?" instead of hanging.
  - Tag each request with an incrementing id and ignore replies whose id isn't the one being awaited, so a late reply from a superseded run can't resolve the wrong promise.
- [ ] Implement `src/game/grader.ts`: pure function `grade(fixture, parseResult): { pass: boolean, detail }`. Includes a small recursive `deepEqual(a, b)` that handles `Date` (compare via `.getTime()`), arrays, plain objects, `Map`, `Set`, primitives. Used for matching `output` on `expect: 'valid'` fixtures.
- [ ] Build `src/components/ChallengeView.tsx`: two-column layout (prompt left, editor right), Run button (`Cmd/Ctrl+Enter` shortcut), Results panel below.
- [ ] Build `src/components/ResultsGrid.tsx`: one row per fixture, ✓/✗ icon, expandable detail showing input, what schema did, and what was expected.
- [ ] Hardcode one Tier 1 challenge in `App.tsx` ("non-empty string") with 4 fixtures (`""` invalid, `"hi"` valid, `123` invalid, `"a"` valid) so we can exercise the whole pipeline.
- [ ] Write `tests/grader.test.ts` covering valid/invalid match, output mismatch, and Date-output equality.
- [ ] Write `tests/runner.test.ts` exercising the worker pipeline end-to-end against fixed sources.

**Automated Verification** (Test cases MUST cover ALL acceptance criteria):
- [ ] `tests/grader.test.ts` — grader returns `pass: true` for matching fixtures across both 'valid' and 'invalid' expected outcomes (Unit) passes.
- [ ] `tests/grader.test.ts` — grader returns `pass: false` and includes detail for: parse-failed-but-expected-valid, parse-succeeded-but-expected-invalid, parsed-output-mismatch (Unit) passes.
- [ ] `tests/runner.test.ts` — runner client compiles and grades a known-good `z.string().min(1)` source against fixed fixtures end-to-end inside Vitest's worker environment (Integration) passes.
- [ ] `tests/runner.test.ts` — runner client returns `compileError` for syntactically invalid TS (Integration) passes.
- [ ] `tests/runner.test.ts` — runner client returns `runtimeError` when the source compiles but exports no `schema` (Integration) passes.
- [ ] `tests/runner.test.ts` — runner client returns `timeout` for a schema whose `.refine` never returns, and the worker is terminated (assert a subsequent run still succeeds) (Integration) passes.
- [ ] `pnpm tsc --noEmit` passes.
- [ ] `pnpm vitest run` passes.

**Manual Verification**:
- [ ] Run `pnpm dev`, load the app, the hardcoded "non-empty string" challenge appears.
  1. Type `z.string().min(1)` after the seeded prefix.
  2. Press `Cmd/Ctrl+Enter`.
  3. All 4 fixture rows show green within 1 second.
- [ ] Same flow, but type `z.string()` instead — the empty-string fixture shows red and expanding the row shows "expected: invalid, got: parsed ''".

---

## Phase 2 — Practice Mode with Real Content

Turn the runner into an actual game: a typed challenge bank, a topic/tier picker, a hint system, and the inferred-type diff panel. By the end of this phase, the app is meaningfully usable for learning Zod.

**Dependencies**: Phase 1

**Tasks**:

- [ ] Add `react-router-dom`. Define routes in `App.tsx`: `/` (redirect to `/practice`), `/practice`, `/daily` (placeholder for Phase 3).
- [ ] Create `src/challenges/types.ts` with `Challenge` and `Fixture` types as defined in Architecture.
- [ ] Create `src/challenges/index.ts` that statically imports every challenge file and exports `challenges: Challenge[]` plus `byTopic(topic)` and `byTier(tier)` helpers.
- [ ] Add `dts-bundle-generator` and write `scripts/build-zod-dts.ts` (run as a `postinstall` script): generates `public/zod.d.ts` by rolling Zod's many `.d.ts` files into a single declaration file. Verify the output type-checks standalone with `tsc --noEmit`.
- [ ] Author Tier 1 (Primitives) challenges in `src/challenges/t1-primitives/` — 5 challenges covering: non-empty string, number with min/max, boolean with default, optional string, regex (UUID). Each has a sibling `<id>.solution.ts`.
- [ ] Author Tier 2 (Composition) challenges in `src/challenges/t2-composition/` — 7 challenges covering: simple object, nested object, array of objects, tuple, record, discriminated union (basic), enum. Each has a sibling `<id>.solution.ts`.
- [ ] Author Tier 3 (Behavior) challenges in `src/challenges/t3-behavior/` — 3 challenges covering: `.refine` for cross-field validation, `.transform` (string → Date for ISO dates), custom error messages. Each has a sibling `<id>.solution.ts`.
- [ ] Write `tests/challenges.test.ts`. Loads challenges from `src/challenges/index.ts` and solutions via `import.meta.glob('../src/challenges/**/*.solution.ts', { eager: true })`. For each challenge: (a) reference solution passes all fixtures via the runner, (b) ≥4 fixtures, (c) ≥1 fixture of each `expect: 'valid'` and `expect: 'invalid'`, (d) ids are unique across the bank.
- [ ] Build `src/routes/practice.tsx`: topic dropdown, tier dropdown, challenge index `(N / total)`, Skip and Next buttons, `<ChallengeView>` for current challenge, persistence of last-attempted challenge per topic in localStorage. Solving marks a challenge done (badge in picker); the user clicks Next to advance — no auto-advance.
- [ ] Extend `<ChallengeView>` to render markdown prompts via `react-markdown`, with a custom `code` component that wraps fenced TS in a `<pre>` (no syntax-highlighting library for MVP). Render `targetType` separately in a labeled `<pre>`.
- [ ] Build `src/components/HintButton.tsx`:
  - Track `attempts` for the current challenge in component state.
  - Hidden until `attempts >= 3`.
  - Click reveals next hint (1 → 2 → 3); each subsequent click reveals deeper.
  - Hints rendered in a collapsible panel beside the editor.
- [ ] Extend `runner.worker.ts` to also return `inferredType: string | null`:
  - Fetch `/zod.d.ts` once per worker spawn (browser-cached) and configure an in-memory `ts.CompilerHost` that serves it as `node_modules/zod/index.d.ts`, plus the user's source as `user.ts` with `type _Inferred = z.infer<typeof schema>;` appended.
  - `ts.createProgram(['user.ts'], { strict: true, moduleResolution: NodeNext, lib: ['ES2022'] }, host)`. Use `program.getTypeChecker()` to find `_Inferred`'s declaration and call `checker.typeToString(checker.getTypeAtLocation(decl))`.
  - On any TS diagnostic blocking type extraction, return `inferredType: null` (panel hides gracefully).
- [ ] Write `tests/inferred-type.test.ts` covering at least: object shape, optional property, union, transform-changed output type. Each verifies the returned string contains the expected fragments.
- [ ] Build `src/components/TypeDiffPanel.tsx`: side-by-side `target` vs `yours`, with a third line showing a simple line-diff (use `diff` package). Hide if `inferredType` is null or `targetType` is absent.
- [ ] Write `tests/hints.test.ts` for the hint state machine: hidden < 3 attempts, level 1 unlocks at 3, levels 2 / 3 reveal on subsequent clicks, never regresses.
- [ ] Add a "solved" indicator per challenge (localStorage by challenge id) and a checkmark badge in the picker.
- [ ] Implement the light/dark theme toggle: both token sets as CSS custom properties under `[data-theme]` on `<html>`, defaulting to light, seeded from `prefers-color-scheme` on first visit only, then persisted to localStorage. The solve flip resolves against the *current* theme, not a hardcoded dark.
- [ ] Build the first-visit start screen (`src/components/StartScreen.tsx`): the loop in one sentence, one worked `z.string()` example with four passing marks, `start` and `I've played before`. Gate on a localStorage flag.
- [ ] Build the challenge-1 margin annotations (`src/components/CoachMarks.tsx`): three in-flow red-pencil notes on spec, editor, and ledger. Dismiss permanently on first Run. In-flow block elements only — no absolute positioning.
- [ ] Build the course (`src/components/Course.tsx`): one SVG row — a slab per challenge on a ground rule, filled behind the frontier, full-ink outline on the current one, hairline ahead, and a dimension line per tier carrying its name and count. No car, no flag. Derives purely from the challenge bank plus the set of solved ids — no separate progress schema to keep in sync.
- [ ] Extend `src/game/persistence.ts` with `zodrace:v1:solved` (a set of challenge ids) and `zodrace:v1:racer` (the display handle, defaulting to a generated `racer <4 hex>`). Zod-validate both on read; treat a failed parse as absent. The handle renames in place from the track — no prompt on the start screen.

**Automated Verification**:
- [ ] `tests/challenges.test.ts` — every challenge's reference `solution.ts` passes all of its fixtures (Integration, runs the actual worker pipeline) passes.
- [ ] `tests/challenges.test.ts` — every challenge has ≥4 fixtures with at least one valid and one invalid expectation (Unit) passes.
- [ ] `tests/challenges.test.ts` — every challenge id is unique across the bank (Unit) passes.
- [ ] `tests/hints.test.ts` — hint reveal state machine: hidden < 3 attempts, level 1 at 3, level 2 / 3 on subsequent clicks, never regresses (Unit) passes.
- [ ] `tests/inferred-type.test.ts` — for `z.object({ a: z.string() })`, worker returns inferred type string containing `{ a: string }` (Integration) passes.
- [ ] `pnpm tsc --noEmit` passes (this is the airtight check on challenge format).
- [ ] `pnpm vitest run` passes.

**Manual Verification**:
- [ ] Practice flow end-to-end:
  1. Open `/practice`, pick topic "Composition", tier 2.
  2. Solve the first challenge correctly on first try — the picker shows a checkmark; clicking Next advances to challenge 2.
  3. Pick a challenge, submit a deliberately wrong schema 3 times — the Hint button appears.
  4. Click Hint three times — three progressively more revealing messages appear.
- [ ] Type-diff panel: in a Tier 2 object challenge, write a schema missing one field. The diff panel highlights the missing field. Add the field, re-run, the diff disappears or matches the target.
- [ ] Refresh the page — the last-attempted challenge for that topic is restored.

---

## Phase 3 — Daily Mode, Sharing, and Deploy

Add the growth engine: a deterministic daily challenge with shareable results, plus deploy. By the end of this phase, the app is live on the public internet.

**Dependencies**: Phase 2

**Tasks**:

- [ ] Implement `src/game/daily.ts`:
  - `dailyChallengeId(date: Date): string` — uses the UTC `YYYY-MM-DD` string, hashes via FNV-1a, indexes `hash % challenges.length` into the full Tier 1–3 bank.
  - `dailyNumber(date: Date): number` — returns `floor((utcMidnight(date) - LAUNCH_UTC) / 86_400_000) + 1` where `LAUNCH_UTC = Date.UTC(2026, 3, 30)`.
- [ ] Implement `src/game/persistence.ts`: typed wrapper over localStorage with namespaced keys (`zodrace:v1:daily:<YYYY-MM-DD>` storing `{ solved, attempts, timeMs, attemptHistory }`, `zodrace:v1:streak`, `zodrace:v1:lastDaily`). Schema-validate reads with Zod itself (eat dog food); on validation failure, treat the value as absent.
- [ ] Implement `src/game/share.ts`:
  - `formatShare({ number, timeMs, attempts, attemptHistory }): string` returns: line 1 `Zod Race #<n> — <m:ss>, <attempts> attempt(s) ⚡`, then up to 6 rows where each row is one attempt and each square is the pass/fail of one fixture in that attempt (🟩 pass, 🟥 fail). Final attempt row will be all 🟩.
  - `parseShare(text): { number, timeMs, attempts } | null` parses line 1 back; emoji rows are decorative and not required to round-trip.
- [ ] Build `src/routes/daily.tsx`:
  - On mount, compute today's challenge id and load it.
  - Track elapsed time (start when editor first focuses or first key is pressed; stop when all fixtures pass).
  - **Attempts counter**: increments on every Run click. The Run that solves the challenge counts as the final attempt (so a one-shot solve = 1 attempt).
  - On solve, persist `{ solved: true, attempts, timeMs, attemptHistory }` to localStorage and show `<ShareCard>` with time, attempts, streak, share string, Copy button.
  - If today already solved (per localStorage), show the share screen directly with a "Replay just for fun" link that hides the share screen and lets them re-solve without affecting state.
- [ ] Build `src/components/ShareCard.tsx`: result card with copy-to-clipboard via `navigator.clipboard.writeText`. Toast on success.
- [ ] Streak logic in `persistence.ts`. On solving today's daily:
  - If `lastDaily === today`: no-op (already counted today).
  - Else if `lastDaily === yesterday` (UTC): `streak += 1`, set `lastDaily = today`.
  - Else (gap of ≥ 1 day, or never solved before): `streak = 1`, set `lastDaily = today`.
  - The streak display is the value AFTER applying the rule above, so a fresh-install solve shows `⚡ 1 day`.
- [ ] Add a top-nav `<Tabs>` between Practice and Daily in `App.tsx`. Today's daily shows a "•" indicator if unsolved.
- [ ] Configure `playwright.config.ts` for Chromium only, baseURL pointing at `pnpm preview`.
- [ ] Write `tests/e2e/practice.spec.ts` (smoke):
  1. Navigate to `/practice`.
  2. Select a known Tier 1 challenge.
  3. Type the known reference solution into the Monaco editor.
  4. Press `Cmd/Ctrl+Enter`.
  5. Assert all fixture rows show the pass icon within 5 seconds.
- [ ] Write `tests/e2e/daily.spec.ts` (smoke):
  1. Navigate to `/daily`.
  2. Type any valid solution that satisfies today's challenge (use a known reference solution by computing today's challenge id in the test setup).
  3. Press `Cmd/Ctrl+Enter`.
  4. Assert the share card appears with attempts=1 and streak=1.
  5. Click Copy and assert the clipboard contains a string starting with `Zod Race #`.
- [ ] Add `vercel.json` (or `vercel build` defaults) configuring the static build output and SPA fallback (`/* → /index.html`).
- [ ] Write `docs/README.md`: project pitch, `pnpm dev` / `pnpm build` / `pnpm test` / `pnpm test:e2e` instructions, deploy steps, how to author a new challenge (link to `src/challenges/types.ts`).
- [ ] Add `pnpm` scripts: `dev`, `build`, `preview`, `test` (vitest), `test:e2e` (playwright), `typecheck` (tsc --noEmit), `lint` (optional eslint), `postinstall` (`tsx scripts/build-zod-dts.ts`).
- [ ] Write `tests/persistence.test.ts` covering streak increment on consecutive days, reset to 1 after a gap, no-op on same-day re-solve. Use a fake clock helper.

**Deviations, decided during implementation.** These are closed; do not re-derive
them.

- **`dailyChallengeId` is a round-robin, not `hash(day) % length`.** FNV-1a over
  the day key collides inside a week on a bank of 15, which contradicts the
  no-collision verification item below. Re-shuffling per cycle does not help
  either: for no challenge to repeat inside any window of `length` days, every
  cycle has to walk the *same* order. So the hash is applied once, to the
  challenge ids, to fix an order; the day index then walks it. The cost is that
  day N+15 shows what day N showed, which is inherent to the no-repeat rule, not
  a defect.
- **The no-collision test caps at the bank size** (`min(30, challenges.length)`),
  because with 15 challenges a 30-day window necessarily contains each one
  twice. Widen it when the bank passes 30.
- **No toast on copy.** The Copy button relabels itself to `copied` for two
  seconds. Same information, at the point of the action, without a floating
  element in a design that has no cards, shadows or radii.
- **The editor publishes itself on `window.zodRaceEditor`,** in production.
  Monaco 0.58 takes input through an EditContext rather than a textarea, so
  synthetic keyboard input appends instead of replacing and the smoke tests
  cannot drive it; and the smoke tests deliberately run against the production
  build, so a dev-only hook would not be there when they need it.
- **The last-daily key is `zodrace:v1:last-daily`,** not `lastDaily`, matching
  the kebab-case of every other key in that namespace.

**Automated Verification**:
- [ ] `tests/daily.test.ts` — `dailyChallengeId` returns the same id when called with two `Date` instances representing the same UTC day at different hours (Unit) passes.
- [ ] `tests/daily.test.ts` — `dailyChallengeId` returns different ids across 30 consecutive days (no collisions in a small window) (Unit) passes.
- [ ] `tests/daily.test.ts` — with the clock pinned to `2026-04-30 UTC`, `dailyNumber(now) === 1`; pinned to `2026-09-18 UTC`, `dailyNumber(now) === 142` (Unit) passes.
- [ ] `tests/share.test.ts` — `parseShare(formatShare(x))` round-trips line 1 (`number`, `timeMs`, `attempts`) for varied inputs (Unit) passes.
- [ ] `tests/persistence.test.ts` — streak increments on consecutive days, resets to 1 after a gap, no-op on same-day re-solve (Unit, with mocked dates) passes.
- [ ] `tests/e2e/practice.spec.ts` (E2E, Playwright) passes against `pnpm preview` build.
- [ ] `tests/e2e/daily.spec.ts` (E2E, Playwright) passes against `pnpm preview` build.
- [ ] `pnpm build` produces a static `dist/` with no errors.
- [ ] `pnpm tsc --noEmit` passes.
- [ ] `pnpm vitest run` passes.

**Manual Verification**:
- [ ] Daily flow:
  1. Open `/daily` on a fresh browser profile.
  2. Solve the challenge.
  3. The share card appears with time, attempts (=1), and streak (=1).
  4. Click Copy — paste into a notes app shows the share string with the emoji rows.
- [ ] Streak persistence:
  1. Solve daily, refresh — share screen shows the same numbers, no replay needed.
  2. Use devtools to set system clock forward one day, reload — daily shows a new challenge; solving increments streak to 2.
- [ ] Deploy to Vercel preview: app loads, both routes work, runner executes correctly in production build (worker chunk and `/zod.d.ts` resolve under the hashed-asset build).

---

## References

- Design doc: `Zod Race — Game Design Outline.md` (project root)
- Zod 4.1 docs: <https://zod.dev>
- TypeScript compiler API (`transpileModule`, `createProgram`): <https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API>
- Monaco React: <https://github.com/suren-atoyan/monaco-react>
- shadcn/ui: <https://ui.shadcn.com>
