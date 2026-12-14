---
id: t1-price-tag
tier: 1
topic: numbers
title: A price above zero
targetType: type Answer = number
note: Decimals are fine here — a price is not necessarily a whole number.
api:
  - z.number
  - z.number().positive
docs:
  - label: Numbers
    url: https://zod.dev/api#numbers
---

## Brief

A price tag. Whatever it says, the shop expects to be paid — zero is a gift
and a negative price is a refund, and neither belongs on the tag.

## Accepts

- Any number greater than zero, decimals included.

## Rejects

- Zero — free is not a price.
- Any negative number.
- Anything that is not a number, including numeric strings.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: 19.99, expect: 'valid' },
  { input: 0.01, expect: 'valid', description: 'one cent still counts' },
  { input: 500, expect: 'valid' },
  { input: 0, expect: 'invalid', description: 'free is not a price' },
  { input: -5, expect: 'invalid' },
  { input: '9.99', expect: 'invalid' },
]
```

## Hints

1. Start from a plain number, then pin down which side of zero it lives on — and decide whether zero itself is in or out.
2. Zod has shorthand checks for sign: one that means strictly above zero, and a looser sibling that would let zero through. The fixtures want the strict one.
3. z.number().positive()

## Solution

```ts
import { z } from "zod"

export const schema = z.number().positive()
```
