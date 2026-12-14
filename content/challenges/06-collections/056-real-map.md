---
id: t2-real-map
tier: 2
topic: collections
title: An actual Map
targetType: type Answer = Map<number, number>
note: Plain objects force string keys. A Map keeps its keys' real types — which is the point.
api:
  - z.map
  - z.int().positive
  - z.number().positive
docs:
  - label: Maps
    url: https://zod.dev/api#maps
---

## Brief

Best lap time per racer number. The racer numbers are numbers — real ones, not
strings — so the data arrives as a Map instance, not a plain object.

## Accepts

- A Map, including an empty one — no laps recorded yet.
- Keys that are positive whole racer numbers.
- Values that are positive lap times.

## Rejects

- A plain object, even with the same entries — it is not a Map.
- A key that is a string, zero, or fractional.
- A value that is not a positive number.
- An array of pairs — that is Map food, not a Map.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: new Map([[3, 101.2]]), expect: 'valid' },
  { input: new Map([[3, 101.2], [7, 99.8]]), expect: 'valid' },
  { input: new Map(), expect: 'valid', description: 'no laps recorded yet' },
  { input: { 3: 101.2 }, expect: 'invalid', description: 'a plain object is not a Map' },
  { input: new Map([['3', 101.2]]), expect: 'invalid', description: 'Map keys keep their type — this one is a string' },
  { input: new Map([[3, 'fast']]), expect: 'invalid' },
  { input: new Map([[0, 101.2]]), expect: 'invalid' },
  { input: [[3, 101.2]], expect: 'invalid', description: 'the raw pairs, never fed to the Map constructor' },
]
```

## Hints

1. The container here is not an object literal — it is a class instance with real-typed keys.
2. z.map takes a key schema and a value schema, and only accepts Map instances.
3. z.map(z.int().positive(), z.number().positive())

## Solution

```ts
import { z } from "zod"

export const schema = z.map(z.int().positive(), z.number().positive())
```
