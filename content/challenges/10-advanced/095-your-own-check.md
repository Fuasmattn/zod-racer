---
id: t3-your-own-check
tier: 3
topic: advanced
title: A gate built from a bare predicate
targetType: type Answer = number
api:
  - z.custom
docs:
  - label: Custom schemas
    url: https://zod.dev/api#custom
---

## Brief

Accept a positive integer that is a power of two — 1, 2, 4, 8 and every
doubling after. No built-in check knows this rule; the whole test, type
included, is yours to write.

## Accepts

- 1, 2, 4, 8, and every power of two above them.

## Rejects

- Every other number — zero, negatives, fractions, 6.
- Non-numbers, including the string "8".

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 1, expect: 'valid', description: 'two to the zero' },
  { input: 8, expect: 'valid' },
  { input: 1024, expect: 'valid' },
  { input: 6, expect: 'invalid' },
  { input: 0, expect: 'invalid', description: 'doubling never reaches zero' },
  { input: -2, expect: 'invalid' },
  { input: 2.5, expect: 'invalid' },
  { input: '8', expect: 'invalid', description: 'the predicate starts from unknown — the type check is on you' },
]
```

## Hints

1. You met rules Zod has no method for back on day 69 — but a refine decorates a schema that already exists; here you build the gate from nothing.
2. Zod can turn a bare predicate on unknown input into a standalone schema — which means the typeof check is part of your predicate, not Zod's job.
3. z.custom((v) => typeof v === "number" && Number.isInteger(v) && v > 0 && (v & (v - 1)) === 0)

## Solution

```ts
import { z } from "zod"

export const schema = z.custom<number>(
  (v) => typeof v === "number" && Number.isInteger(v) && v > 0 && (v & (v - 1)) === 0,
)
```
