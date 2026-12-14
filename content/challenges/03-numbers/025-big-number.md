---
id: t1-big-number
tier: 1
topic: numbers
title: A number too big for number
targetType: type Answer = bigint
note: Bounds on a bigint schema take bigint arguments — 0n, not 0.
api:
  - z.bigint
  - z.bigint().min
docs:
  - label: BigInts
    url: https://zod.dev/api#bigints
---

## Brief

A view counter for something that went very, very viral. Past 2^53, a plain
JavaScript number starts silently losing count, so the counter travels as a
bigint. It counts views, so it never goes below zero.

## Accepts

- Any bigint that is zero or more.
- Bigints far beyond what a number could count exactly.

## Rejects

- Negative bigints — you cannot unwatch something.
- Plain numbers, even whole ones — a number is not a bigint.
- Strings and everything else.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 123n, expect: 'valid' },
  { input: 0n, expect: 'valid', description: 'nobody has watched it yet' },
  { input: 9007199254740993n, expect: 'valid', description: 'past the point where number loses count' },
  { input: -1n, expect: 'invalid' },
  { input: 42, expect: 'invalid', description: 'a number is not a bigint' },
  { input: '42', expect: 'invalid' },
]
```

## Hints

1. The values carry an n suffix — that is a different primitive type than number, and it gets its own schema.
2. Zod has a bigint schema with the familiar bound checks, but their arguments must be bigints too: write the floor as 0n.
3. z.bigint().min(0n)

## Solution

```ts
import { z } from "zod"

export const schema = z.bigint().min(0n)
```
