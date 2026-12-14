---
id: t2-coordinates
tier: 2
topic: collections
title: A pin on the map
targetType: type Answer = [number, number]
api:
  - z.tuple
  - z.number().min
  - z.number().max
docs:
  - label: Tuples
    url: https://zod.dev/api#tuples
---

## Brief

A pin is two numbers in a fixed order: latitude first, then longitude. Each
position has its own range. Nothing before, nothing after.

## Accepts

- Exactly two numbers.
- Latitude first: -90 to 90, both ends included.
- Longitude second: -180 to 180, both ends included.

## Rejects

- Fewer than two elements, or more than two.
- A value outside its position's range — position decides the rule.
- A coordinate supplied as a string.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: [52.4, 0.26], expect: 'valid' },
  { input: [-90, -180], expect: 'valid', description: 'both ends included' },
  { input: [90, 180], expect: 'valid' },
  { input: [52.4], expect: 'invalid', description: 'too few' },
  { input: [52.4, 0.26, 7], expect: 'invalid', description: 'catches z.array — nothing after the end' },
  { input: [100, 50], expect: 'invalid', description: 'position one is latitude, capped at 90' },
  { input: ['52.4', 0.26], expect: 'invalid' },
  { input: 52.4, expect: 'invalid' },
]
```

## Hints

1. An array says "many of one thing". This is "exactly these, in this order".
2. z.tuple takes an array of schemas, one per position — and the length is part of the deal.
3. z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)])

## Solution

```ts
import { z } from "zod"

export const schema = z.tuple([
  z.number().min(-90).max(90),
  z.number().min(-180).max(180),
])
```
