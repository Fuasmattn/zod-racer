# Zod 4.6 Curriculum Research — Feature Coverage & Didactic Sequencing

Date: 2026-12-08
Scope: coverage checklist + ordering principles for ~100 exercise-based challenges in the Zod Racer game.

**Verification method:** every API below was probed at runtime against the installed `zod@4.6.7` (`node_modules/zod`, probe script executed with `node --input-type=module`), and deprecations were read from the installed `.d.ts` files (`node_modules/zod/v4/classic/schemas.d.ts`, `errors.d.ts`, `compat.d.ts`). Doc anchors were verified against the live table of contents of https://zod.dev/api on 2026-12-08. "Verified: yes" means the exact call ran (or the type/`.d.ts` entry was confirmed) in 4.6.7.

Legend: **B** = beginner, **I** = intermediate, **A** = advanced. Groups are in prerequisite order — each group assumes the ones above it.

---

## Part A — Zod 4.6.7 feature-area checklist (challenge categories)

### Group 1 — First parses & primitives (B)

Prerequisites: none. This is where `parse`/`safeParse` and `z.infer` are introduced; everything else builds on them.

| API | Verified in 4.6.7 | Avoid (deprecated alt) | Docs | Diff |
|---|---|---|---|---|
| `z.string()`, `z.number()`, `z.boolean()` | yes | — | https://zod.dev/api#primitives | B |
| `.parse()`, `.safeParse()` (+ `result.success` / `result.data` / `result.error`) | yes | — | https://zod.dev/basics#parsing-data | B |
| `.parseAsync()`, `.safeParseAsync()` | yes | — | https://zod.dev/basics#parsing-data | I (defer until async refine) |
| `z.infer<typeof S>` | yes (type-level, `compat.d.ts` confirms) | `z.TypeOf`/`z.Infer` deprecated → `z.output` | https://zod.dev/basics#inferring-types | B |
| `z.input<T>` vs `z.output<T>` | yes | `schema._input`/`._output` deprecated per `schemas.d.ts:12-14` | https://zod.dev/api#input-output | I (teach with transforms) |

### Group 2 — Primitive long tail (B)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.bigint()`, `z.date()`, `z.symbol()` | yes | — | https://zod.dev/api#primitives | B |
| `z.undefined()`, `z.null()`, `z.void()` | yes | — | https://zod.dev/api#primitives | B |
| `z.any()`, `z.unknown()` | yes | — | https://zod.dev/api#unknown | B |
| `z.never()` | yes | — | https://zod.dev/api#never | I (needs unions/objects to motivate) |
| `z.nan()` | yes | — | https://zod.dev/api#primitives | I (curiosity item) |
| `z.literal("x")`, `z.literal(null)` | yes | — | https://zod.dev/api#literals | B |
| `z.literal(["red","green"])` (multi-value, v4 feature) + `.values` | yes (parsed `'red'`; `.values` is a Set) | — | https://zod.dev/api#literals | I |

### Group 3 — String checks & string transforms (B→I)

Prereq: Group 1 (string, parse).

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `.min()`, `.max()`, `.length()` | yes | — | https://zod.dev/api#strings | B |
| `.regex()`, `.includes()`, `.startsWith()`, `.endsWith()` | yes | — | https://zod.dev/api#strings | B |
| `.uppercase()`, `.lowercase()` (validators, not transforms) | yes | — | https://zod.dev/api#strings | I |
| `.trim()`, `.toLowerCase()`, `.toUpperCase()`, `.normalize()` (overwrite-style transforms, output type stays `string`) | yes | — | https://zod.dev/api#strings | I |
| `.slugify()` | yes | — | https://zod.dev/api#strings | I (nice-to-have) |

### Group 4 — Top-level string formats (I)

Prereq: Group 3. **Zod 4 rename:** all of these are top-level functions; the method forms (`z.string().email()` etc.) still run in 4.6.7 but are `@deprecated` in `schemas.d.ts:113-169` — challenges must teach `z.email()`, not `z.string().email()`.

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.email()` | yes | `z.string().email()` deprecated | https://zod.dev/api#emails | B/I |
| `z.url()`, `z.httpUrl()`, `z.hostname()` | yes | `.url()` method deprecated | https://zod.dev/api#urls | I |
| `z.uuid()`, `z.uuidv4()`, `z.uuidv6()`, `z.uuidv7()`, `z.guid()` | yes | `.uuid()` method deprecated | https://zod.dev/api#uuids | I |
| `z.emoji()` | yes | `.emoji()` method deprecated | https://zod.dev/api#string-formats | I |
| `z.base64()`, `z.base64url()`, `z.hex()` | yes | `.base64()` method deprecated | https://zod.dev/api#string-formats | I |
| `z.jwt()` | yes | `.jwt()` method deprecated | https://zod.dev/api#jwts | I |
| `z.nanoid()`, `z.cuid()`, `z.cuid2()`, `z.ulid()`, `z.xid()`, `z.ksuid()` | yes | method forms deprecated; note `z.cuid()` itself carries a "CUID v1 deprecated by its authors" warning (`core/schemas.d.ts:221`) — prefer `z.cuid2()` in challenges | https://zod.dev/api#string-formats | I |
| `z.ipv4()`, `z.ipv6()`, `z.cidrv4()`, `z.cidrv6()` | yes | method forms deprecated | https://zod.dev/api#ip-addresses / #ip-blocks-cidr | I |
| `z.hash("sha256")` (also md5/sha1/sha384/sha512 etc.) | yes | — | https://zod.dev/api#hashes | I |
| `z.e164()` | yes | — | https://zod.dev/api#phone-numbers | I |
| `z.mac()`, `z.iban()`, `z.creditCard()`, `z.currencyCode()` | yes (all four; newer 4.x additions) | — | https://zod.dev/api#mac-addresses, #ibans, #credit-card-numbers, #currency-codes | I |
| `z.iso.date()`, `z.iso.time()`, `z.iso.datetime()`, `z.iso.duration()` | yes (incl. `datetime({ offset, local, precision })`) | `z.string().datetime()/.date()/.time()/.duration()` deprecated (`schemas.d.ts:163-169`) | https://zod.dev/api#iso-datetimes, #iso-dates, #iso-times | I |
| `z.stringFormat("name", regexOrFn)` (custom format) | yes | — | https://zod.dev/api#custom-formats | A |

### Group 5 — Numbers, ints, bigints, dates (B→I)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.number().gt/gte/lt/lte()` (aliases `.min()`/`.max()`) | yes | — | https://zod.dev/api#numbers | B |
| `.positive()`, `.negative()`, `.nonnegative()`, `.nonpositive()` | yes | — | https://zod.dev/api#numbers | B |
| `.int()`, `.multipleOf()` | yes | `.step()` deprecated → `.multipleOf()` (`schemas.d.ts:355`); `.safe()` deprecated (now identical to `.int()`, `:348`); `.finite()` deprecated no-op — v4 `z.number()` already rejects ±Infinity (`:357`) | https://zod.dev/api#numbers | B |
| `z.int()` (top-level, safe-integer) | yes | prefer over `z.number().int()` in v4 | https://zod.dev/api#integers | B |
| `z.int32()`, `z.uint32()`, `z.float32()`, `z.float64()` | yes | — | https://zod.dev/api#integers | I |
| `z.int64()`, `z.uint64()` (parse **bigint**, verified output typeof `bigint`) | yes | — | https://zod.dev/api#bigints | I |
| `z.bigint()` + `.positive()/.min()/.max()/.multipleOf()` (bigint args) | yes | — | https://zod.dev/api#bigints | I |
| `z.date().min()/.max()` | yes | `.minDate`/`.maxDate` props deprecated (`schemas.d.ts:462-464`) | https://zod.dev/api#dates | I |

### Group 6 — Optionality, defaults, fallbacks (B→I)

Prereq: Groups 1–2; best taught right before objects so optional keys make sense.

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `.optional()` / `z.optional()` | yes | — | https://zod.dev/api#optionals | B |
| `.nullable()`, `.nullish()` | yes | — | https://zod.dev/api#nullables, #nullish | B |
| `.nonoptional()` | yes | — | https://zod.dev/api#optionals | I |
| `z.exactOptional()` / `.exactPartial()` (key may be absent but not `undefined`; verified: `{a: undefined}` fails, `{}` passes) | yes | — | https://zod.dev/api#exactpartial | A |
| `.default(value)` (applies to **output**; short-circuits parsing on `undefined`) | yes | — | https://zod.dev/api#defaults | B |
| `.prefault(value)` (v4: "default the **input**", then parse — e.g. runs transforms/checks on the fallback) | yes | — | https://zod.dev/api#prefaults | I |
| `.catch(fallback)` (fallback on any parse failure; verified `z.number().catch(0).parse('bad') === 0`) | yes | — | https://zod.dev/api#catch | I |

### Group 7 — Coercion & stringbool (I)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.coerce.string()/.number()/.boolean()/.bigint()/.date()` | yes | — | https://zod.dev/api#coercion | I |
| Gotcha: `z.coerce.boolean()` is `Boolean(x)` truthiness (verified: `0 → false`, `1 → true`) | yes | use `z.stringbool()` for "true"/"false" strings | https://zod.dev/api#coercion | I |
| `z.stringbool()` (parses `"true"/"yes"/"1"… → true`, `"false"/"no"/"0"… → false`; custom `{ truthy, falsy }` verified) | yes | — | https://zod.dev/api#stringbool | I |

### Group 8 — Objects (B→A). The heart of the curriculum.

Prereq: Groups 1–3, 6.

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.object({...})` (default: strips unknown keys) | yes | `.strip()` is a no-op in v4 | https://zod.dev/api#objects | B |
| `z.strictObject({...})` | yes | `.strict()` method marked "Consider `z.strictObject(A.shape)` instead" (`schemas.d.ts`) | https://zod.dev/api#zstrictobject | I |
| `z.looseObject({...})` | yes | `.passthrough()` `@deprecated` → `z.looseObject()`/`.loose()` (`schemas.d.ts:494`) | https://zod.dev/api#zlooseobject | I |
| `.catchall(schema)` | yes | — | https://zod.dev/api#catchall | I |
| `.shape`, `.keyof()` (also top-level `z.keyof()`) | yes | — | https://zod.dev/api#shape, #keyof | I |
| `.extend({...})` and spread `z.object({...A.shape, ...B.shape})` | yes | `.merge()` `@deprecated` → `A.extend(B.shape)` (`schemas.d.ts:505`) | https://zod.dev/api#extend | I |
| `.safeExtend({...})` (type-safe overrides only) | yes | — | https://zod.dev/api#safeextend | A |
| `.pick({a: true})`, `.omit({a: true})` | yes | — | https://zod.dev/api#pick, #omit | I |
| `.partial()` / `.partial({mask})`, `.required()` / `.required({mask})` | yes | — | https://zod.dev/api#partial, #required | I |
| `z.deepPartial(schema)` (top-level helper, verified) | yes | note: removed in early v4, reintroduced as top-level fn | https://zod.dev/api#deep-partial | A |
| Recursive objects via **getter** in shape (verified: `get children() { return z.array(Category) }`) | yes | — | https://zod.dev/api#recursive-objects | A |

### Group 9 — Collections: arrays, tuples, records, maps, sets (B→I)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.array(T)` + `.min()/.max()/.length()` | yes | — | https://zod.dev/api#arrays | B |
| `.nonempty()` (verified `[]` fails) | yes | — | https://zod.dev/api#arrays | B |
| `z.tuple([A, B])` + rest arg `z.tuple([A, B], Rest)` (verified variadic parse) | yes | — | https://zod.dev/api#tuples | I |
| `z.record(KeySchema, ValueSchema)` — **v4 requires both args at type level** (`schemas.d.ts:577`: `record<Key, Value>(keyType, valueType, …)`); single-arg is a type error (runtime happens not to throw — don't rely on it) | yes | v3 single-arg `z.record(value)` gone | https://zod.dev/api#zrecord | I |
| Enum-keyed records are **exhaustive** (verified: `z.record(z.enum(['a','b']), z.number())` fails on `{a:1}`) | yes | — | https://zod.dev/api#zrecord | A |
| `z.partialRecord(Key, Value)` (relaxes exhaustiveness, verified) | yes | — | https://zod.dev/api#zpartialrecord | A |
| `z.looseRecord(Key, Value)` | yes | — | https://zod.dev/api#zlooserecord | A |
| `z.map(K, V)`, `z.set(V)` + set `.min()/.max()/.size()` (verified) | yes | — | https://zod.dev/api#maps, #sets | I |

### Group 10 — Enums (B→I)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.enum(["a","b","c"])` + `.enum` accessor | yes | — | https://zod.dev/api#enums | B |
| `z.enum(NativeTSEnum)` (object/native-enum form, verified) | yes | `z.nativeEnum()` `@deprecated`, merged into `z.enum()` (`schemas.d.ts:613`) | https://zod.dev/api#enums | I |
| `.exclude([...])`, `.extract([...])` | yes | — | https://zod.dev/api#enums | I |

### Group 11 — Unions & composition (I→A)

Prereq: Groups 8, 10, literals.

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.union([A, B])` (+ `{ error }` param, verified) | yes | — | https://zod.dev/api#unions | I |
| `z.discriminatedUnion("key", [...])` | yes | — | https://zod.dev/api#discriminated-unions | I |
| `z.getDiscriminatedOption(union, value)` | yes (export exists) | — | https://zod.dev/api#zgetdiscriminatedoption | A |
| `z.xor([A, B])` — exclusive union, **exists in 4.6.7** (verified; newer 4.x addition) | yes | — | https://zod.dev/api#exclusive-unions-xor | A |
| `z.intersection(A, B)` / `A.and(B)` | yes | for objects prefer `.extend()`; intersections can't use object methods | https://zod.dev/api#intersections | A |

### Group 12 — Refinements (I→A)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `.refine(fn)` and `.refine(fn, { error })` (verified custom message) | yes | v3 `{ message }` → v4 `{ error }` | https://zod.dev/api#refine | I |
| `.refine(fn, { abort: true })` (stop later checks), `{ when }` gating (both verified) | yes | — | https://zod.dev/api#refine | A |
| `.refine` with `{ path: [...] }` for object-level errors on a field | yes (schema param accepted) | — | https://zod.dev/api#refine | A |
| `.superRefine((val, ctx) => ctx.addIssue(...))` — still works; plain-string `addIssue` verified | yes | docs mark it legacy: prefer `.check()`; `err.addIssue` on ZodError deprecated → push to `.issues` (`errors.d.ts:13`) | https://zod.dev/api#superrefine | A |
| `.check((ctx) => ctx.issues.push({ code: "custom", message, input: ctx.value }))` (v4 low-level API, verified) | yes | — | https://zod.dev/api#check | A |
| Top-level `z.refine` / `z.check` / `z.property("length", schema)` / `z.properties({...})` — exist as exports; `z.property`/`z.properties` return **checks** to pass into `.check()`, not standalone schemas (verified: no `.safeParse`) | yes | — | https://zod.dev/api#property, #properties | A |
| Async refinements → require `.parseAsync()` | yes | — | https://zod.dev/api#refinements | A |

### Group 13 — Error customization & formatting (I→A)

**Zod 4 unification:** one `error` param replaces v3 `message`, `invalid_type_error`, `required_error`, and `errorMap` (https://zod.dev/error-customization). All verified in 4.6.7:

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| Schema-level: `z.string({ error: "need a string" })` | yes | v3 `message`/`invalid_type_error`/`required_error` | https://zod.dev/error-customization | I |
| Error function: `z.string({ error: (iss) => iss.input === undefined ? "required" : "bad type" })` (verified) | yes | v3 `errorMap` | https://zod.dev/error-customization | A |
| Per-check: `z.string().min(5, { error: "min5" })` (string shorthand `min(5, "min5")` also works) | yes | — | https://zod.dev/error-customization | I |
| Per-parse: `schema.safeParse(data, { error: (iss) => ... })` (verified) | yes | — | https://zod.dev/error-customization | A |
| `z.config(z.locales.en())` + `zod/locales` (verified) | yes | `z.setErrorMap`/`z.getErrorMap` deprecated → `z.config()` (`compat.d.ts:34-37`) | https://zod.dev/error-customization | A |
| `error.issues` (array of `$ZodIssue`) | yes | `ZodIssueCode` const deprecated → raw string codes like `"invalid_type"` (`compat.d.ts:9`) | https://zod.dev/error-formatting | I |
| `z.treeifyError(err)`, `z.prettifyError(err)` (returns string), `z.flattenError(err)` | yes | `err.format()`/`err.flatten()` methods deprecated → `z.treeifyError` (`errors.d.ts:7,10`); `z.formatError` exists but is the legacy formatter | https://zod.dev/error-formatting | I |

### Group 14 — Transforms & pipes (I→A)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `.transform(fn)` (verified `'abc' → 3`) | yes | — | https://zod.dev/api#transform | I |
| `.pipe(schema)` (verified transform→number pipe) | yes | — | https://zod.dev/api#pipes | I |
| `z.preprocess(fn, schema)` (verified `42 → "42"`) | yes | — | https://zod.dev/api#preprocess | I |
| `.overwrite(fn)` (type-preserving transform, keeps introspectability; verified `2 → 4`) | yes | — | https://zod.dev/api#transforms | A |
| `z.input` vs `z.output` divergence (the payoff concept here) | yes | — | https://zod.dev/api#input-output | A |

### Group 15 — Codecs (A)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.codec(InSchema, OutSchema, { decode, encode })` (verified round-trip `'42' ⇄ 42`) | yes | — | https://zod.dev/codecs | A |
| `z.decode/z.encode/z.safeDecode/z.safeEncode` + `…Async` variants (all 8 verified as functions) | yes | — | https://zod.dev/codecs#async-and-safe-variants | A |
| `z.invertCodec(codec)` | yes | — | https://zod.dev/codecs#inverting-codecs | A |
| **No built-in codec library**: `z.codecs` is `undefined` in 4.6.7. zod.dev/codecs#useful-codecs provides copy-paste implementations (`stringToNumber`, `stringToInt`, `stringToBigInt`, `isoDatetimeToDate`, `epochSecondsToDate`, `epochMillisToDate`, `json(schema)`, `utf8ToBytes`, `base64ToBytes`, `hexToBytes`, `stringToURL`, `stringToHttpURL`, `uriComponent`, …) — challenges should have learners *build* these | verified absent | — | https://zod.dev/codecs#useful-codecs | A |

### Group 16 — Advanced type modeling (A)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `z.lazy(() => schema)` | yes | — | https://zod.dev/api#recursive-objects | A |
| `.brand<"UserId">()` / `.brand("UserId")` | yes | — | https://zod.dev/api#branded-types | A |
| `.readonly()` | yes | — | https://zod.dev/api#readonly | A |
| `z.templateLiteral(["hello, ", z.string()])` (verified) | yes | — | https://zod.dev/api#template-literals | A |
| `z.json()` (any JSON-serializable value, verified) | yes | — | https://zod.dev/api#json | A |
| `z.file()` + `.min(bytes)/.max(bytes)/.mime([...])` (verified chain) | yes | — | https://zod.dev/api#files | A |
| `z.custom<T>(fn)` | yes | — | https://zod.dev/api#custom | A |
| `z.instanceof(Class)` | yes | — | https://zod.dev/api#instanceof | A |
| `z.promise(T)` | yes (exists) | deprecated in v4 docs — await before parsing instead; skip or make it a trivia challenge | https://zod.dev/api#promises | A |
| `z.function({ input: [...], output })` → `.implement(fn)` / `.implementAsync(fn)` (**v4 shape** — not v3 `.args().returns()`; both verified) | yes | v3 `z.function().args().returns()` gone | https://zod.dev/api#functions | A |

### Group 17 — Metadata, registries, JSON Schema (A)

| API | Verified | Avoid | Docs | Diff |
|---|---|---|---|---|
| `.meta({ id, title, description, examples })` (verified via globalRegistry read-back) | yes | — | https://zod.dev/metadata | A |
| `.describe("...")` / `.description` | yes (works; *not* `@deprecated` in 4.6.7 d.ts) | docs recommend `.meta()`; `.describe` kept for Zod-3 compat | https://zod.dev/metadata | I |
| `z.globalRegistry`, `z.registry()` + `.add()/.get()` (verified) | yes | — | https://zod.dev/metadata#registries | A |
| `z.toJSONSchema(schema)` (verified: emits draft 2020-12) | yes | third-party `zod-to-json-schema` unnecessary in v4 | https://zod.dev/json-schema | A |
| `z.fromJSONSchema(...)` (exists in 4.6.7 — newer addition) | yes | — | https://zod.dev/json-schema | A |

### Quick deprecation cheat-sheet (v3 → v4 renames to test learners on)

All confirmed from installed `.d.ts` or runtime:

- `z.string().email()` (and all format methods) → **`z.email()`** etc. (`schemas.d.ts:113-169`)
- `{ message }` / `invalid_type_error` / `required_error` / `errorMap` → **`{ error }`** (https://zod.dev/error-customization)
- `.strict()` / `.passthrough()` → **`z.strictObject()` / `z.looseObject()`** (`schemas.d.ts:494` + "Consider…" notes)
- `.merge(B)` → **`.extend(B.shape)`** or spread (`schemas.d.ts:505`)
- `z.nativeEnum(E)` → **`z.enum(E)`** (`schemas.d.ts:613`)
- `z.record(V)` → **`z.record(K, V)`** (two args required)
- `err.format()` / `err.flatten()` → **`z.treeifyError()` / `z.flattenError()` / `z.prettifyError()`** (`errors.d.ts:7-11`)
- `z.setErrorMap()` → **`z.config()`** (`compat.d.ts:34`)
- `.safe()`, `.finite()`, `.step()` on numbers → no-op/renamed (**`.int()`**, default-finite, **`.multipleOf()`**)
- `z.promise()` → avoid; await then parse
- `.superRefine()` → still fine, but **`.check()`** is the v4-native low-level API

---

## Part B — Sequencing principles for the 100 challenges

All source URLs were verified to resolve on 2026-12-08. Some canonical publisher DOIs (Taylor & Francis, Wiley) block automated clients, so verified open PDF copies are cited alongside.

### B1 — Sequencing principles (numbered, actionable)

1. **Cognitive load: one new concept per exercise.**
   *What it says:* Working memory is severely limited for novel information; instruction must sequence simple-to-complex (manage intrinsic load) and strip everything unrelated to the learning target (extraneous load).
   *Source:* Sweller, van Merriënboer & Paas (2019), "Cognitive Architecture and Instructional Design: 20 Years Later," *Educational Psychology Review* — https://link.springer.com/article/10.1007/s10648-019-09465-5
   *Apply:* Each of the 100 challenges introduces exactly one new item from the Part-A checklist; everything else in the starter code is already-known API. Game chrome (story, timer, visuals) must never be part of the puzzle.

2. **Worked example → completion problem → generation (guidance fading).**
   *What it says:* Novices learn more from studying worked examples than solving; fade worked-out steps one at a time (backward fading tested best) into completion problems, then full problem solving.
   *Source:* Renkl & Atkinson (2003), *Educational Psychologist* 38(1), DOI 10.1207/S15326985EP3801_3 — PDF: https://mrbartonmaths.com/resourcesnew/8.%20Research/Explicit%20Instruction/Structuring%20the%20Transition%20From%20Example%20Study%20to%20Problem%20Solving.pdf
   *Apply:* Per new API, micro-sequence: (a) complete working schema shown, (b) one blank to fill (`z.object({ name: ___ })`), (c) "fix this broken schema", (d) write from scratch. Fade the *last* step first.

3. **Expertise reversal: supports that help novices hurt experts.**
   *What it says:* Worked examples and heavy guidance become redundant, then harmful, as learner knowledge grows.
   *Source:* Kalyuga, Ayres, Chandler & Sweller (2003), *Educational Psychologist* 38(1), DOI 10.1207/S15326985EP3801_4 — PDF: https://mrbartonmaths.com/resourcesnew/8.%20Research/Explicit%20Instruction/The%20Expertise%20Reversal%20Effect.pdf
   *Apply:* Challenges ~70–100 drop pre-filled skeletons, inline hints, and API reminders entirely; allow confident players to skip ahead or dismiss hints.

4. **Scaffolding then fading (contingency, fading, transfer of responsibility).**
   *What it says:* Support should be contingent on current performance and systematically withdrawn, transferring responsibility to the learner.
   *Sources:* van de Pol, Volman & Beishuizen (2010), *Educational Psychology Review* — https://link.springer.com/article/10.1007/s10648-010-9127-6 ; origin: Wood, Bruner & Ross (1976), DOI 10.1111/j.1469-7610.1976.tb00381.x
   *Apply:* Early challenges get starter code, type-error hints, and expected-output panels; remove one support layer every ~10–15 challenges. Show hints only after a failed attempt, not by default.

5. **Block early, interleave later.**
   *What it says:* Interleaved (shuffled) practice beat blocked practice 63% vs 20% on a delayed test, because it forces learners to *choose* the technique, not just execute it; blocking is still right for first encounters.
   *Source:* Rohrer & Taylor (2007), *Instructional Science* 35, DOI 10.1007/s11251-007-9015-8 — PDF: https://gwern.net/doc/psychology/spaced-repetition/2007-rohrer.pdf
   *Apply:* First 2–3 exercises of each new API are blocked (topic named in the level); later challenges are mixed "repair this schema" tasks where the learner must decide among e.g. `.optional()` vs `.nullable()` vs `z.union` vs `.default()` without the level title giving it away.

6. **Spaced retrieval: old APIs keep reappearing.**
   *What it says:* Testing beats restudying for long-term retention (even though restudy feels better short-term); spacing practice over time reliably beats massing.
   *Sources:* Roediger & Karpicke (2006), *Psychological Science* 17(3) — PDF: https://gwern.net/doc/psychology/spaced-repetition/2006-roediger.pdf ; Cepeda et al. (2006), *Psychological Bulletin* 132(3) — PDF: https://www.evullab.org/pdf/CepedaPashlerVulWixtedRohrer-PB-2006.pdf
   *Apply:* Every later challenge is a retrieval event for 2–3 earlier APIs at expanding intervals — challenge 60's product schema still demands `z.coerce` and `z.email()` from ~challenge 15. No API "retires" once taught.

7. **Bloom's revised taxonomy → exercise formats.**
   *What it says:* Remember / Understand / Apply / Analyze / Evaluate / Create as increasing cognitive complexity (relaxed hierarchy).
   *Sources:* Krathwohl (2002), *Theory Into Practice* 41(4) — PDF: https://ocw.metu.edu.tr/pluginfile.php/9009/mod_resource/content/1/s15430421tip4104_2.pdf ; UNC Learning Center — https://learningcenter.unc.edu/tips-and-tools/higher-order-thinking/ (note: the classic Vanderbilt Bloom's page is gone — don't cite it).
   *Apply:* Map formats to levels and shift the mix upward across the 100: "which schema matches this data" (remember/understand) → fill one method (apply) → "why does this schema reject this input" (analyze) → "both schemas pass; which is safer and why" (evaluate) → "model this API response from scratch" (create).

8. **Desirable difficulties.**
   *What it says:* Spacing, interleaving, testing, and reduced feedback slow apparent learning but improve retention and transfer; fluent-feeling practice often doesn't.
   *Source:* Bjork & Bjork (2011), "Making Things Hard on Yourself, But in a Good Way" — https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/04/EBjork_RBjork_2011.pdf
   *Apply:* Mid/late challenges tolerate a wrong first attempt — e.g. withhold the exact validator error until attempt two. Don't tune every challenge to be instantly winnable.

9. **Productive failure: attempt before instruction.**
   *What it says:* Generating (imperfect) solutions to a novel problem *before* instruction produced better deep learning and transfer than instruction-first (Kapur, N=309).
   *Source:* Kapur (2008), "Productive Failure," *Cognition and Instruction* 26(3), DOI 10.1080/07370000802212669 — PDF: https://arch.kuleuven.be/studeren/tall/artikels/productive-failure-kapur.pdf/@@download/file/Productive%20Failure%20Kapur.pdf
   *Apply:* Open each new topic group by asking the learner to validate a tricky payload with APIs they already know (they'll partially fail), *then* reveal the purpose-built Zod API (e.g. struggle with `.refine()` on unions before meeting `z.discriminatedUnion`). The failed attempt makes the explainer land.

### B2 — Matt Pocock / Total TypeScript exercise philosophy (verified 2026-12-08)

- **Problem-first, not lecture-first.** "Instead of sitting through hours of lectures, you'll be presented with problematic code and a concise explanation of what needs to be done." — https://www.totaltypescript.com/
- **Problem/solution file pairs + failing tests as the feedback loop.** Every exercise is a `*.problem` file (learner's workspace) and `*.solution` file (reference); exercises run in watch mode and "You'll know if you've succeeded because the tests will pass." Prescribed workflow: check the docs → find something relevant → try it. — https://github.com/total-typescript/beginners-typescript-tutorial (same format: https://github.com/total-typescript/typescript-generics-workshop)
- **Prior art for this exact curriculum:** Pocock ships a free Zod tutorial in this format: "In each exercise, I'll explain a problem, and you'll be asked to try to find a solution" — hints, Zod doc links, in-browser editor, solution video/file only after the attempt. — https://www.totaltypescript.com/tutorials/zod (mine it for topic sequencing before writing our 100).
- **Small cumulative steps:** "The exercises build upon another, demonstrating the most important TypeScript concepts in a variety of different contexts." — https://www.totaltypescript.com/
- **His `/teach` skill (found):** https://github.com/mattpocock/skills (`skills/productivity/teach/SKILL.md`; raw: https://raw.githubusercontent.com/mattpocock/skills/main/skills/productivity/teach/SKILL.md). Key tenets, mapping directly onto B1:
  - "Fluency can give the user an illusory sense of mastery, but storage strength is the real goal… retrieval practice… Spacing… Interleaving" (explicit Bjork framing).
  - "The lesson should be short, and completable very quickly… each lesson should give the user a single tangible win" (load management).
  - "Teach the knowledge first, then get the user to practice the skills via an interactive feedback loop… For acquiring knowledge, difficulty is the enemy… For skill acquisition, difficulty is the tool."
  - Feedback "as tight as possible… immediately — and ideally automatically."
  - Keep the learner "challenged 'just enough'" (zone of proximal development); ground lessons in a mission ("why the learner wants the skill") or they "feel too abstract."

### B3 — Synthesis: the challenge template for Zod Racer

Pocock's format is a worked implementation of the B1 literature: problem-first (Kapur), one concept per small exercise (Sweller), attempt-then-solution (fading), failing tests as immediate retrieval feedback (Roediger & Karpicke), concepts recombined in varied contexts (interleaving/spacing). In the game, the schema validator plays the role of his failing test suite. Each challenge should therefore:

1. Present a concrete payload + broken/incomplete schema (problem-first).
2. Let the learner attempt from a docs-shaped hint (the Part-A doc URL is the hint link).
3. Validate automatically and immediately (tight loop).
4. Reveal explainer + reference solution only after the attempt.
5. Re-require 2–3 earlier APIs, and — past the midpoint — stop naming the target API in the challenge title.
