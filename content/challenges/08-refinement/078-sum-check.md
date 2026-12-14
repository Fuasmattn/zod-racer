---
id: t3-sum-check
tier: 3
topic: refinement
title: A total that has to add up
targetType: type Answer = { items: { price: number }[]; total: number }
note: Prices are whole cents — integers, so the sums are exact.
api:
  - z.object
  - z.array
  - z.int
  - z.object().refine
docs:
  - label: Arrays
    url: https://zod.dev/api#arrays
  - label: Refinements
    url: https://zod.dev/api#refine
---

## Brief

An invoice: a list of line items, each with a price in whole cents, and a total field. Only trust an invoice whose items actually sum to its total.

## Accepts

- Items whose prices add up exactly to total.
- An empty item list with a total of zero.

## Rejects

- A total that differs from the sum of the item prices.
- A price that is not a whole number of cents.
- Items that are not a list, or an invoice that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { items: [{ price: 300 }, { price: 450 }], total: 750 }, expect: 'valid' },
  { input: { items: [], total: 0 }, expect: 'valid', description: 'an empty invoice sums to zero' },
  { input: { items: [{ price: 300 }], total: 300 }, expect: 'valid' },
  { input: { items: [{ price: 300 }, { price: 450 }], total: 700 }, expect: 'invalid' },
  { input: { items: [{ price: 300 }], total: 0 }, expect: 'invalid' },
  { input: { items: [{ price: 2.5 }], total: 2.5 }, expect: 'invalid', description: 'whole cents only' },
  { input: { items: 750, total: 750 }, expect: 'invalid' },
]
```

## Hints

1. Every element can be right while the whole is wrong — the rule belongs to the container.
2. Refine the object and reduce over items, comparing the running sum to total.
3. z.object({ items: z.array(z.object({ price: z.int() })), total: z.int() }).refine((v) => v.items.reduce((sum, item) => sum + item.price, 0) === v.total)

## Solution

```ts
import { z } from "zod"

export const schema = z
  .object({
    items: z.array(z.object({ price: z.int() })),
    total: z.int(),
  })
  .refine((v) => v.items.reduce((sum, item) => sum + item.price, 0) === v.total)
```
