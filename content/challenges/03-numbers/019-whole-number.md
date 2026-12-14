---
id: t1-whole-number
tier: 1
topic: numbers
title: A number with nothing after the dot
targetType: type Answer = number
note: Zod 4 gives integers their own top-level schema — no chaining needed.
api:
  - z.int
docs:
  - label: Integers
    url: https://zod.dev/api#integers
---

## Brief

A headcount. People arrive in whole units — nobody has ever seated two and a
half guests. The schema below went live and let a fraction through; tighten it.

## Accepts

- Any whole number: positive, negative, or zero.

## Rejects

- Any number with a fractional part.
- NaN — it is not a count of anything.
- Anything that is not a number, including numeric strings.

## Starter

```ts
import { z } from "zod"

// Shipped on a Friday. On Monday, 2.5 guests had checked in.
export const schema = z.number()
```

## Fixtures

```ts
const fixtures = [
  { input: 3, expect: 'valid' },
  { input: 0, expect: 'valid' },
  { input: -7, expect: 'valid', description: 'negative, but still whole' },
  { input: 2.5, expect: 'invalid', description: 'the fraction is the problem' },
  { input: '3', expect: 'invalid' },
  { input: NaN, expect: 'invalid' },
]
```

## Hints

1. The type is right — number — but the value needs one more property: no fractional part.
2. Zod 4 treats integers as their own top-level schema, a sibling of z.number(), not a check bolted onto it (the older z.number().int() still exists).
3. z.int()

## Solution

```ts
import { z } from "zod"

export const schema = z.int()
```
