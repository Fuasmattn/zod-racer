---
id: t1-either-absence
tier: 1
topic: optionality
title: Two kinds of nothing
targetType: type Answer = string | null | undefined
note: The output keeps whichever nothing came in — null stays null, undefined stays undefined.
api:
  - z.string
  - z.string().nullish
docs:
  - label: Nullish
    url: https://zod.dev/api#nullish
  - label: Nullables
    url: https://zod.dev/api#nullables
---

## Brief

A bio field, filled in by whatever client version each user still runs. Old
apps send null, new ones leave the value out entirely, and both mean the same
thing: no bio. A present bio can be any string — even an empty one, because
emptiness is not absence.

## Accepts

- Any string, the empty string included — it was sent, after all.
- null, passed through as null.
- undefined, passed through as undefined.

## Rejects

- Anything that is neither a string nor one of the two nothings — numbers, booleans.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 'be kind, rewind', expect: 'valid' },
  { input: '', expect: 'valid', description: 'empty is still present — a string was sent' },
  { input: null, expect: 'valid', output: null, description: 'the old clients speak null' },
  { input: undefined, expect: 'valid', output: undefined, description: 'the new clients send nothing at all' },
  { input: 7, expect: 'invalid' },
  { input: false, expect: 'invalid', description: 'falsy is not absent' },
]
```

## Hints

1. The last two days each allowed one kind of nothing. Today both kinds arrive, and both must pass.
2. You could stack the two wrappers you already know — Zod also says it in one word, a wrapper that admits null and undefined together.
3. z.string().nullish()

## Solution

```ts
import { z } from "zod"

export const schema = z.string().nullish()
```
