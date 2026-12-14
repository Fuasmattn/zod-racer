# The 100-day course

One challenge per day, 100 days, beginner to the edge of what Zod 4 can do.
Each row is one markdown file in `content/challenges/`; the file order is the
course order. This document is the map — the didactic reasoning behind the
order is at the bottom.

Legend: **day** is the position in the course, **slug** names the file
(`content/challenges/<leg>/<nn>-<slug>.md`, id `t<tier>-<slug>`), **teaches**
is the one new thing the challenge introduces, **revisits** marks deliberate
retrieval of earlier material.

## Leg 1 — first steps (days 1–8, tier 1)

The mental model: a schema is a gatekeeper you describe, `safeParse` is the
gate. One primitive at a time, then the first constraints.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 1 | hello-string | `z.string()` — the gate itself | — |
| 2 | hello-number | `z.number()`; `NaN` and `Infinity` are not numbers here | — |
| 3 | hello-boolean | `z.boolean()`; no truthiness, `"true"` is a string | — |
| 4 | exact-value | `z.literal()` — a schema can demand one exact value | — |
| 5 | non-empty-string | `.min()` on a string — constraining, not just typing | — |
| 6 | bounded-number | `.min()`/`.max()` on numbers | — |
| 7 | only-null | `z.null()`; null is a value, not an absence | — |
| 8 | launch-check | checkpoint: username field, type + floor + ceiling in one schema | days 1, 5, 6 |

## Leg 2 — strings (days 9–18, tier 1)

Zod 4 puts formats at the top level: `z.email()`, not `z.string().email()`.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 9 | email | `z.email()` | — |
| 10 | uuid | `z.uuid()` | — |
| 11 | web-address | `z.url()` / `z.httpUrl()` | — |
| 12 | starts-and-ends | `.startsWith()` / `.endsWith()` | — |
| 13 | somewhere-inside | `.includes()` | min/max |
| 14 | pattern | `.regex()` — when no built-in fits | — |
| 15 | calendar-date | `z.iso.date()` | — |
| 16 | timestamp | `z.iso.datetime()` | — |
| 17 | ip-address | `z.ipv4()` | — |
| 18 | slug-check | checkpoint: URL slug — regex + length bounds | days 5, 6, 14 |

## Leg 3 — numbers (days 19–28, tier 1)

Numbers beyond `number`: integers, screwed-down ranges, bigints, real Dates,
and the first taste of coercion.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 19 | whole-number | `z.int()` | — |
| 20 | price-tag | `.positive()` / `.nonnegative()` | — |
| 21 | exclusive-bounds | `.gt()`/`.lt()` vs `.gte()`/`.lte()` | — |
| 22 | step-size | `.multipleOf()` | — |
| 23 | machine-int | `z.int32()` — machine-width ranges | — |
| 24 | percent | checkpoint-style: 0–100 int | days 19, 21 |
| 25 | big-number | `z.bigint()` + bounds | — |
| 26 | real-date | `z.date()` — Date instances, not strings | day 16 contrast |
| 27 | number-from-text | `z.coerce.number()` — first output-changing schema | — |
| 28 | model-year | checkpoint: coerced int in a bounded range | days 19, 21, 27 |

## Leg 4 — optionality (days 29–36, tier 1)

What "missing" means: `undefined` vs `null` vs absent vs fallback.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 29 | maybe-there | `.optional()` | — |
| 30 | explicitly-empty | `.nullable()` | — |
| 31 | either-absence | `.nullish()` | — |
| 32 | sensible-default | `.default()` — output when input is `undefined` | — |
| 33 | soft-landing | `.catch()` — output when parsing fails | — |
| 34 | default-vs-prefault | `.prefault()` — the default that still gets validated | day 32 |
| 35 | no-longer-optional | `.nonoptional()` | day 29 |
| 36 | tolerant-setting | checkpoint: coerce + bounds + default | days 21, 27, 32 |

## Leg 5 — objects (days 37–48, tier 2)

The shape of real data. Everything before this was a single value.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 37 | first-object | `z.object()` | — |
| 38 | nested-object | objects inside objects | — |
| 39 | optional-field | optional object properties | day 29 |
| 40 | no-stowaways | `z.strictObject()` — unknown keys rejected | — |
| 41 | open-door | `z.looseObject()` — unknown keys kept | day 40 contrast |
| 42 | typed-extras | `.catchall()` | days 40, 41 |
| 43 | pick-and-choose | `.pick()` / `.omit()` | — |
| 44 | extend | `.extend()` — build on a base schema | — |
| 45 | all-optional | `.partial()` | day 29 |
| 46 | all-required | `.required()` | day 45 |
| 47 | just-the-keys | `.keyof()` | day 4 |
| 48 | user-record | checkpoint: nested strict object, formats, defaults | days 9, 32, 38, 40 |

## Leg 6 — collections (days 49–58, tier 2)

Many of a thing: arrays, tuples, records, maps, sets.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 49 | list-of | `z.array()` | — |
| 50 | never-empty | `.nonempty()` / `.min(1)` on arrays | day 5 analogy |
| 51 | sized-list | `.min()`/`.max()`/`.length()` on arrays | — |
| 52 | coordinates | `z.tuple()` — fixed positions, fixed types | — |
| 53 | tuple-with-tail | tuple rest element | day 52 |
| 54 | lookup-table | `z.record(key, value)` — both arguments in Zod 4 | — |
| 55 | every-key-counts | record with enum keys vs `z.partialRecord()` | day 54 |
| 56 | real-map | `z.map()` | day 54 contrast |
| 57 | no-duplicates | `z.set()` + size bounds | — |
| 58 | cargo-manifest | checkpoint: array of objects + record | days 37, 49, 54 |

## Leg 7 — unions (days 59–68, tier 2)

One of several things: enums, unions, and how to split on a discriminator.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 59 | fixed-choices | `z.enum()` | day 4 |
| 60 | literal-union | `z.literal([...])` — several exact values | days 4, 59 |
| 61 | this-or-that | `z.union()` of primitives | — |
| 62 | shapes-in-union | union of object shapes | days 37, 61 |
| 63 | tagged-shapes | `z.discriminatedUnion()` | day 62 |
| 64 | narrowing-choices | `.exclude()` / `.extract()` on enums | day 59 |
| 65 | both-at-once | `z.intersection()` | day 44 contrast |
| 66 | id-of-two-kinds | checkpoint-style: uuid or positive int | days 10, 19, 61 |
| 67 | exactly-one | `z.xor()` — union that refuses overlap | day 61 |
| 68 | event-stream | checkpoint: discriminated union with per-variant constraints | days 16, 40, 63 |

## Leg 8 — refinement (days 69–80, tier 3)

Rules Zod has no method for, and errors worth reading. `errorContains`
fixtures start here.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 69 | own-rule | `.refine()` | — |
| 70 | say-why | `.refine(fn, { error })` — the message is part of the schema | day 69 |
| 71 | matching-fields | cross-field refine on an object | days 37, 69 |
| 72 | blame-the-field | refine with `path` — errors that point somewhere | day 71 |
| 73 | many-complaints | `.check()` / `ctx.addIssue` — several issues at once | day 70 |
| 74 | custom-type-error | `{ error }` on the schema itself | — |
| 75 | per-check-messages | `error` on `.min()`, `.max()`, formats | days 5, 74 |
| 76 | date-window | start before end | days 26, 71 |
| 77 | conditional-field | if `type` is X, field Y must exist | days 63 alt., 71 |
| 78 | sum-check | aggregate rule over an array | days 49, 69 |
| 79 | password-rules | several refinements, several messages | days 70, 73 |
| 80 | signup-form | checkpoint: object + formats + cross-field + messages | days 9, 37, 71, 75 |

## Leg 9 — transformation (days 81–90, tier 3)

Schemas that return something other than what came in. `output` fixtures
carry the weight here.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 81 | change-on-the-way | `.transform()` | — |
| 82 | tidy-input | `.trim()` / `.toLowerCase()` — validate, then normalise | day 81 |
| 83 | text-to-date | `z.iso.datetime()` → `.transform()` → `Date` | days 16, 26, 81 |
| 84 | check-after-change | `.pipe()` — validate the transformed value | day 81 |
| 85 | clean-before-check | `z.preprocess()` | day 84 contrast |
| 86 | yes-or-no | `z.stringbool()` — env-var booleans | day 3 |
| 87 | two-way-street | `z.codec()` — decode is just the start | day 83 |
| 88 | split-the-list | CSV string → array | days 49, 81, 84 |
| 89 | rename-on-arrival | transform reshaping an object | days 37, 81 |
| 90 | query-params | checkpoint: coerce + default + stringbool + pipe | days 27, 32, 84, 86 |

## Leg 10 — advanced (days 91–100, tier 3)

The edge: recursion, JSON itself, template literals, files, and two bosses.

| day | slug | teaches | revisits |
| --- | ---- | ------- | -------- |
| 91 | tree-of-things | `z.lazy()` — a schema that names itself | days 37, 49 |
| 92 | any-json | `z.json()` — all of JSON, nothing else | — |
| 93 | sized-string-literal | `z.templateLiteral()` | days 4, 14 |
| 94 | known-instance | `z.instanceof()` | — |
| 95 | your-own-check | `z.custom()` | days 69, 94 |
| 96 | file-gate | `z.file()` + `.mime()` + size | — |
| 97 | frozen-config | `.readonly()` | days 37, 48 |
| 98 | branded-id | `.brand()` — the type-level fence | day 10 |
| 99 | expression-tree | boss: recursive discriminated union | days 63, 91 |
| 100 | the-whole-race | boss: one schema using a leg's worth of everything | many |

## Why this order

The sequencing applies five principles from exercise-design research and from
Total TypeScript's problem-first style — sources, verification notes and the
full Zod 4.6.7 API checklist are in
[`research/2026-12-08-zod-curriculum.md`](research/2026-12-08-zod-curriculum.md):

1. **One new concept per challenge.** Every non-checkpoint day introduces
   exactly one API or idea; everything else in the challenge is already known.
2. **Scaffolding fades within each leg.** A leg's opening challenge carries a
   nearly-complete starter (fix one blank); mid-leg starters are the plain
   `export const schema = z.` stub; checkpoint starters give nothing away.
3. **Blocked practice first, interleaving after.** Legs are blocked by topic
   so the new idea gets uninterrupted practice, but every checkpoint and every
   "revisits" cell deliberately pulls in earlier legs — spaced retrieval,
   roughly a leg's distance apart.
4. **Mental model before API name.** Briefs state the data problem ("the
   input is a string; the output is a Date"), never the method name. The
   method name arrives in hint 2, the exact call in hint 3 — the
   nudge → mechanism → answer ladder the bank already follows.
5. **Checkpoints are synthesis, not repetition.** Each leg ends by combining
   the leg's concepts with at least two earlier legs under a realistic brief
   (a form, a config, a manifest) — application and analysis rather than
   recall, in Bloom's terms.

Harness limits that shaped the list: grading is synchronous `safeParse`, so
async refinements, `parseAsync` and Promise schemas are out; grading observes
parse behaviour only, so registries, metadata, `toJSONSchema` and function
schemas are out; fixtures travel by `postMessage`, so inputs stick to
structured-cloneable values. `.brand()` and `.readonly()` are kept despite
weak runtime observability because the course would otherwise skip ideas a
Zod user meets in real code; their fixtures grade the underlying schema and
the brief carries the type-level story.
