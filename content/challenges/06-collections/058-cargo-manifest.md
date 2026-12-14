---
id: t2-cargo-manifest
tier: 2
topic: collections
title: The cargo manifest
targetType: type Manifest = { items: { sku: string; qty: number }[]; holds: Record<string, number> }
api:
  - z.object
  - z.array
  - z.array().min
  - z.record
  - z.string().min
  - z.int().min
docs:
  - label: Objects
    url: https://zod.dev/api#objects
  - label: Arrays
    url: https://zod.dev/api#arrays
  - label: Records
    url: https://zod.dev/api#zrecord
---

## Brief

Before the freighter lifts off, dispatch files the manifest. Under items, every
line of cargo: a sku and how many. Under holds, the crate count per hold code —
whichever holds got used this run. An empty manifest moves nothing and files
nothing.

## Accepts

- An object with exactly two concerns: items and holds.
- items: one or more lines, each with a non-empty sku and a whole qty of one or more.
- holds: any number of hold codes, including none; codes are non-empty strings, counts are whole numbers of zero or more.

## Rejects

- An empty items list — a manifest with no cargo.
- Any line with a missing, empty, or malformed field.
- A hold count that is negative, fractional, or not a number.
- A manifest missing items or holds entirely.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  {
    input: { items: [{ sku: 'hyperdrive', qty: 1 }], holds: { 'aft-2': 1 } },
    expect: 'valid',
  },
  {
    input: {
      items: [
        { sku: 'coil', qty: 3 },
        { sku: 'plating', qty: 12 },
      ],
      holds: {},
    },
    expect: 'valid',
    description: 'no hold counts filed yet',
  },
  { input: { items: [], holds: { 'aft-2': 1 } }, expect: 'invalid', description: 'a manifest with no cargo moves nothing' },
  { input: { items: [{ sku: '', qty: 1 }], holds: {} }, expect: 'invalid' },
  { input: { items: [{ sku: 'coil', qty: 0 }], holds: {} }, expect: 'invalid' },
  { input: { items: [{ sku: 'coil', qty: 2 }], holds: { 'aft-2': 'three' } }, expect: 'invalid' },
  { input: { items: [{ sku: 'coil', qty: 2 }] }, expect: 'invalid', description: 'holds is required, even when empty' },
  { input: [], expect: 'invalid', description: 'the manifest is one object' },
]
```

## Hints

1. Three shapes you already know, nested: an envelope holding a list of lines and a lookup table.
2. z.object for the envelope and for each line; z.array with a floor for the lines; z.record with a key schema and a value schema for the holds.
3. z.object({ items: z.array(z.object({ sku: z.string().min(1), qty: z.int().min(1) })).min(1), holds: z.record(z.string().min(1), z.int().min(0)) })

## Solution

```ts
import { z } from "zod"

export const schema = z.object({
  items: z
    .array(
      z.object({
        sku: z.string().min(1),
        qty: z.int().min(1),
      }),
    )
    .min(1),
  holds: z.record(z.string().min(1), z.int().min(0)),
})
```
