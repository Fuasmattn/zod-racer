# Authoring a challenge

A challenge is one markdown file in `content/challenges/<leg>/<day>-<slug>.md`.
`scripts/build-challenges.ts` compiles the whole directory into typed modules
under `src/challenges/generated/` (gitignored); the markdown is the source of
truth. The course order is the lexicographic file order, which is why day
numbers are three digits: `001` to `100`.

The validation loop while writing:

```sh
pnpm exec tsx scripts/check-challenges.ts content/challenges/02-strings
```

It runs the same rules as the test suite — per file, with no shared state, so
several challenges can be authored in parallel. The full suite
(`pnpm test`) remains the authority and additionally checks bank-wide rules
(unique ids, contiguous topics).

## The file

````markdown
---
id: t1-non-empty-string
tier: 1
topic: first-steps
title: A string with something in it
targetType: type Answer = string
api:
  - z.string
  - z.string().min
docs:
  - label: Strings
    url: https://zod.dev/api#strings
---

## Brief

Accept any string with at least one character.

## Accepts

- A string of one character or more.
- A single space — that is a character.

## Rejects

- The empty string.
- Anything that is not a string, including null and undefined.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'hi', expect: 'valid' },
  { input: ' ', expect: 'valid', description: 'a space is a character' },
  { input: '', expect: 'invalid' },
  { input: 123, expect: 'invalid' },
]
```

## Hints

1. Start from the type of the thing itself, then constrain it.
2. A string has a length, and Zod can set a floor under it.
3. z.string().min(1)

## Solution

```ts
import { z } from "zod"

export const schema = z.string().min(1)
```
````

## The grammar, exactly

The frontmatter parser is deliberately tiny — not YAML. It accepts three
shapes: `key: scalar`, a list of `- scalar` items, and a list of
`- label:` + `url:` pairs (for `docs`). Scalars may be bare or
double-quoted; quote only when the value starts or ends with a space.
`id`, `tier`, `topic`, `title`, `api`, `docs` are required; `targetType` and
`note` are optional.

- `id` is `t<tier>-<slug>` and the slug must equal the filename slug (the part
  after `<day>-`). Ids are stable forever — the daily picker hashes them.
- `topic` must be one of the `Topic` union in `src/challenges/types.ts` and
  must match the leg directory.
- Section headings are exactly `## Brief`, `## Accepts`, `## Rejects`,
  `## Starter`, `## Fixtures`, `## Hints`, `## Solution` — all required.
- `Accepts`/`Rejects` are `- ` bullet lists; `Hints` is an ordered list of
  exactly three one-line items; `Starter`, `Fixtures`, `Solution` are exactly
  one ` ```ts ` fence each.
- The fixtures fence must declare `const fixtures = [...]` in **plain
  JavaScript** — no type annotations, no `satisfies` (the generator pins the
  type; the checker evaluates the fence as JS). Import lines are stripped.
- Hints are rendered as plain text, not markdown — no backticks, no bold.

## What the harness can and cannot grade

Grading is: compile the player's source, take its exported `schema`, run
**synchronous** `safeParse` on every fixture input.

- No async anywhere: no `parseAsync`, no async `.refine`/`.transform`.
- Fixture inputs and outputs travel by `postMessage`, so they must be
  structured-cloneable: plain data, `Date`, `Map`, `Set`, `BigInt`, `Error`,
  `File` are fine; functions, symbols, `URL` instances are not.
- `output` on a valid fixture asserts the parsed value (deep equality;
  `NaN`/`-0`/`Date`/`Map`/`Set` handled). Omit it unless the challenge is
  about the output — asserting it forbids equally-correct schemas.
- `errorContains` on an invalid fixture matches the first issue, rendered as
  `path.to.field: message` (case-insensitive substring). Use it only in
  challenges about error messages.
- Type-level effects (`.brand()`, `z.infer`) are invisible to the grader; a
  challenge may teach them in the brief and hints, but its fixtures can only
  enforce the runtime part.

## Rules the suite enforces

- The solution passes every fixture, through the real runner.
- The bare starter does **not** pass (otherwise the challenge asks nothing).
- `z.any()` fails at least one fixture — include a wrong-type or
  wrong-shape rejection so a non-answer cannot score.
- At least four fixtures, at least one `valid` and one `invalid`.
- `errorContains` only on `invalid` fixtures.
- Every `api` path resolves against the installed Zod (`z.string().min`
  means: `z.string` is callable, the result has `.min`). This is what pins
  the bank to Zod 4 — a deprecated path that still exists resolves, so prefer
  the Zod 4 canonical API (see below).
- Every `docs` URL is `https://zod.dev/...`, distinct within the challenge.

## Zod 4, not Zod 3

Write every solution, hint and `api` path in Zod 4 idiom:

- Top-level formats: `z.email()`, `z.uuid()`, `z.url()`, `z.ipv4()`,
  `z.iso.date()`, `z.iso.datetime()` — never `z.string().email()`.
- `z.strictObject({...})` / `z.looseObject({...})` — never `.strict()` /
  `.passthrough()`.
- `.extend()` or spreading `.shape` — never `.merge()`.
- `z.record(keySchema, valueSchema)` — the key schema is required.
- Custom messages: `{ error: "..." }` — never `message:`,
  `invalid_type_error:` or `required_error:`.
- `z.int()`, `z.int32()` for integers; `z.number().int()` only as a mention.
- Multi-value literals: `z.literal(['a', 'b'])`.

## Voice

Look at `content/challenges/01-first-steps/005-non-empty-string.md` and the
course doc (`docs/curriculum.md`) before writing.

- **Titles** are lowercase, concrete, slightly wry: "A string with something
  in it", "A date that arrives as text". Never "Challenge 12: Unions".
- **Brief** states the data problem in one or two sentences — the mental
  model, never the API name. "The input is a string. The output is a Date."
  The player should know *what* before they wonder *how*.
- **Accepts/Rejects** are the spec. Each bullet is one concrete, checkable
  claim; together they predict every fixture. A reader should never be
  surprised by a fixture.
- **Hints** escalate: (1) a conceptual nudge, no API; (2) the mechanism —
  which family of API and why; (3) the exact answer, e.g. `z.string().min(1)`.
- **Fixture descriptions** give the reason the case exists ("a space is a
  character"), not a restatement of the input. Only where a failure would
  puzzle.
- **note** (frontmatter) is for one aside that is neither accept nor reject:
  "No coercion — the input is already a number."
- Checkpoint challenges (each leg's last day) combine the leg with earlier
  legs under a realistic brief; their starter is the bare
  `import { z } from "zod"\n\nexport const schema = z.` stub. A leg's
  *opening* challenge may instead ship a nearly-complete starter with one
  gap to fill, so the new idea is seen before it is produced.
