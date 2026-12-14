---
id: t2-lookup-table
tier: 2
topic: collections
title: Spare parts, counted
targetType: type Answer = Record<string, number>
api:
  - z.record
  - z.string().min
  - z.int().min
docs:
  - label: Records
    url: https://zod.dev/api#zrecord
---

## Brief

The parts shelf is an object, but nobody knows its keys in advance: part names
map to how many are in stock. Every key follows one rule, every value another.

## Accepts

- Any number of entries, including none — an empty shelf is still a shelf.
- Keys that are non-empty strings.
- Values that are whole numbers of zero or more.

## Rejects

- The empty string as a key — keys are validated too.
- A value that is negative, fractional, or not a number at all.
- An array.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: {}, expect: 'valid', description: 'an empty shelf is still a shelf' },
  { input: { 'energy-binder': 2 }, expect: 'valid' },
  { input: { coupling: 0, stabilizer: 7 }, expect: 'valid', description: 'zero in stock is a count too' },
  { input: { coupling: 'two' }, expect: 'invalid' },
  { input: { coupling: -1 }, expect: 'invalid' },
  { input: { coupling: 1.5 }, expect: 'invalid' },
  { input: { '': 4 }, expect: 'invalid', description: 'keys are validated too' },
  { input: [], expect: 'invalid' },
]
```

## Hints

1. An object with known keys is z.object. This one's keys are data, not design.
2. z.record takes two schemas — one for the keys, one for the values. In Zod 4 both are required.
3. z.record(z.string().min(1), z.int().min(0))

## Solution

```ts
import { z } from "zod"

export const schema = z.record(z.string().min(1), z.int().min(0))
```
