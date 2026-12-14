---
id: t1-exclusive-bounds
tier: 1
topic: numbers
title: Between, but only touching one end
targetType: type Answer = number
note: .min() and .max() are aliases for the inclusive pair, .gte() and .lte().
api:
  - z.number().gt
  - z.number().lte
docs:
  - label: Numbers
    url: https://zod.dev/api#numbers
---

## Brief

The probability that a flaky test passes. It does sometimes pass, so zero is
out; it might pass every time, so one stays in. The two ends of the range are
not treated the same — one boundary is excluded, the other included.

## Accepts

- Any number greater than zero and at most one.
- Exactly one — the inclusive end.

## Rejects

- Exactly zero — the exclusive end.
- Anything above one or below zero.
- Anything that is not a number.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 0.5, expect: 'valid' },
  { input: 1, expect: 'valid', description: 'the top boundary is in' },
  { input: 0.0001, expect: 'valid', description: 'barely above zero still counts' },
  { input: 0, expect: 'invalid', description: 'the bottom boundary is out' },
  { input: 1.0001, expect: 'invalid' },
  { input: -0.3, expect: 'invalid' },
  { input: '0.5', expect: 'invalid' },
]
```

## Hints

1. Two bounds, but not the same kind: the fixtures accept exactly 1 and reject exactly 0 — strictly-greater on one side, at-most on the other.
2. Zod has four comparison checks on numbers: gt and lt exclude the boundary, gte and lte include it (min and max are just other names for the gte/lte pair).
3. z.number().gt(0).lte(1)

## Solution

```ts
import { z } from "zod"

export const schema = z.number().gt(0).lte(1)
```
