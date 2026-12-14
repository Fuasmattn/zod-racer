---
id: t2-both-at-once
tier: 2
topic: unions
title: Through both gates
targetType: type Both = number
api:
  - z.intersection
  - z.union
  - z.string().and
docs:
  - label: Intersections
    url: https://zod.dev/api#intersections
  - label: Unions
    url: https://zod.dev/api#unions
---

## Brief

Two systems each publish what they tolerate: the first takes text or a
number, the second takes a number or a boolean. A value passed to both must
satisfy both lists at once — two gates in series, and only what clears both
gets through.

## Accepts

- Any number — the one type on both lists.

## Rejects

- Strings — the first gate waves them through, the second does not.
- Booleans — the second gate's favourite, unknown to the first.
- null, objects, and everything else on neither list.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 42, expect: 'valid' },
  { input: 0, expect: 'valid' },
  { input: -3.5, expect: 'valid' },
  { input: 'hello', expect: 'invalid', description: 'clears the first gate, stops at the second' },
  { input: true, expect: 'invalid', description: 'clears the second gate, stops at the first' },
  { input: null, expect: 'invalid' },
  { input: {}, expect: 'invalid' },
]
```

## Hints

1. Yesterday's tools said "either"; this value must satisfy both descriptions at the same time.
2. z.intersection(A, B) — or A.and(B) — accepts only what both schemas accept. For combining objects prefer .extend(); intersections earn their keep on primitives and refinements like this.
3. z.intersection(z.union([z.string(), z.number()]), z.union([z.number(), z.boolean()]))

## Solution

```ts
import { z } from "zod"

const firstGate = z.union([z.string(), z.number()])
const secondGate = z.union([z.number(), z.boolean()])

export const schema = z.intersection(firstGate, secondGate)
```
