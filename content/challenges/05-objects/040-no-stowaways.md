---
id: t2-no-stowaways
tier: 2
topic: objects
title: No stowaways
targetType: type Answer = { amount: number; currency: string }
note: Plain z.object() would quietly drop the extra key. Here, dropping is not enough — a typo must fail loudly.
api:
  - z.strictObject
  - z.number().positive
  - z.string().length
docs:
  - label: Strict objects
    url: https://zod.dev/api#zstrictobject
  - label: Objects
    url: https://zod.dev/api#objects
---

## Brief

A payment instruction: an amount and a currency, and nothing else. If a caller
sends a key you did not declare — a typo, a stale field, a stowaway — the whole
payload must be rejected, not silently trimmed.

## Accepts

- An object with exactly two keys: a positive amount and a three-letter currency.

## Rejects

- Any key beyond amount and currency, however harmless it looks.
- A missing amount or currency.
- An amount of zero or less, or a currency of the wrong length.
- Anything that is not an object.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: { amount: 25, currency: 'EUR' }, expect: 'valid' },
  { input: { amount: 0.5, currency: 'JPY' }, expect: 'valid' },
  {
    input: { amount: 25, currency: 'EUR', amnt: 9000 },
    expect: 'invalid',
    description: 'the typo is the whole point',
  },
  { input: { amount: 25, currency: 'EUR', note: 'thanks' }, expect: 'invalid' },
  { input: { amount: 25 }, expect: 'invalid' },
  { input: { amount: -5, currency: 'EUR' }, expect: 'invalid' },
  { input: { amount: 25, currency: 'EURO' }, expect: 'invalid' },
  { input: 'EUR 25', expect: 'invalid' },
]
```

## Hints

1. The default object schema shrugs at unknown keys. You need the variant that treats them as errors.
2. Zod 4 has a stricter sibling of z.object(), a top-level function — not a method tacked on afterwards.
3. z.strictObject({ amount: z.number().positive(), currency: z.string().length(3) })

## Solution

```ts
import { z } from "zod"

export const schema = z.strictObject({
  amount: z.number().positive(),
  currency: z.string().length(3),
})
```
